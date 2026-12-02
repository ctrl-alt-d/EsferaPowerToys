import { NotaValueHelper } from '../dataProviders/NotaValueHelper.js';
import { NotesAggregationHelper } from '../dataProviders/NotesAggregationHelper.js';

/**
 * Construeix el model del visualitzador a partir del model intern de notes.
 */
export class VisualitzadorModelBuilder {
    constructor(notaValueHelper = new NotaValueHelper(), notesAggregationHelper = new NotesAggregationHelper()) {
        this.notaValueHelper = notaValueHelper;
        this.notesAggregationHelper = notesAggregationHelper;
    }

    /**
     * Converteix les dades d'alumnes en un model orientat a renderitzar el resum visual.
     * @param {Array<Object>} dadesAlumnes
     * @param {number|typeof NotesAggregationHelper.MODE_AGREGAT} evaluation
     * @param {number} maxAvaluacions
     * @returns {{students: Array<Object>}}
     */
    construeixModel(dadesAlumnes, evaluation = 1, maxAvaluacions = 0) {
        const students = (dadesAlumnes || [])
            .filter(alumne => alumne && alumne.continguts && !alumne.skipped && !alumne.error)
            .map(alumne => this.construeixAlumne(alumne, evaluation, maxAvaluacions))
            .filter(Boolean)
            .sort((a, b) => a.nom.localeCompare(b.nom));

        return { students };
    }

    /**
     * Construeix el model d'un alumne.
     */
    construeixAlumne(alumne, evaluation, maxAvaluacions) {
        const notes = this.obtéNotesAvaluació(alumne, evaluation, maxAvaluacions);
        if (!Array.isArray(notes)) return null;

        const subjects = this.construeixAssignatures(notes);
        if (subjects.length === 0) return null;

        return {
            id: String(alumne.idAlumne ?? alumne.idMatricula ?? alumne.nom ?? ''),
            nom: alumne.nom ?? '',
            subjects,
        };
    }

    /**
     * Obté el bloc de notes corresponent a l'avaluació seleccionada.
     */
    obtéNotesAvaluació(alumne, evaluation, maxAvaluacions = 0) {
        if (this.notesAggregationHelper.ésModeAgregació(evaluation)) {
            return this.notesAggregationHelper.obtéNotesAgregades(alumne, maxAvaluacions);
        }

        const avaluacio = this.notesAggregationHelper.obtéAvaluacióFinal(alumne?.avaluacions, evaluation);
        const idAvaluacio = avaluacio?.id;

        if (idAvaluacio && alumne.continguts[idAvaluacio]) {
            return alumne.continguts[idAvaluacio];
        }

        const notesValues = Object.values(alumne.continguts || {});
        return notesValues.at(-2) || notesValues.at(-1) || [];
    }

    /**
     * Agrupa mòduls i RAs mantenint una ordenació estable per codi.
     */
    construeixAssignatures(notes) {
        const ordenades = [...notes]
            .filter(nota => nota && nota.codi)
            .sort((a, b) => String(a.codi).localeCompare(String(b.codi)));
        const subjectMap = new Map();

        ordenades.forEach(nota => {
            const code = String(nota.codi);
            if (String(nota.jerarquia) === '2' || !code.includes('_')) {
                if (!subjectMap.has(code)) {
                    subjectMap.set(code, {
                        code,
                        name: nota.nom || code,
                        ras: [],
                    });
                }

                const subject = subjectMap.get(code);
                subject.final = this.normalitzaNota(nota);
                if (nota.provisional !== undefined) subject.provisional = nota.provisional;
            }
        });

        ordenades.forEach(nota => {
            const code = String(nota.codi);
            if (String(nota.jerarquia) === '2' || !code.includes('_')) return;

            const subjectCode = this.obtéCodiAssignatura(code, subjectMap);
            if (!subjectCode) return;

            const subject = subjectMap.get(subjectCode);
            subject.ras.push({
                key: this.obtéEtiquetaRA(code, subjectCode),
                raw: this.normalitzaNota(nota),
            });
        });

        return Array.from(subjectMap.values()).filter(subject =>
            subject.final !== '' || subject.ras.length > 0 || !this.notaValueHelper.ésBuit(subject.provisional)
        );
    }

    /**
     * Detecta el mòdul pare d'una RA a partir del prefix més llarg existent.
     */
    obtéCodiAssignatura(code, subjectMap) {
        return Array.from(subjectMap.keys())
            .filter(subjectCode => code.startsWith(`${subjectCode}_`))
            .sort((a, b) => b.length - a.length)[0] || null;
    }

    /**
     * Genera l'etiqueta curta de la RA.
     */
    obtéEtiquetaRA(code, subjectCode) {
        return code.replace(`${subjectCode}_`, '').replace('_IC10', '');
    }

    /**
     * Normalitza qualitatives A10 i quantitatives textuals.
     */
    normalitzaNota(nota) {
        return this.notaValueHelper.obtéValorContingut(nota);
    }

    /**
     * Resol la nota efectiva d'un mòdul: la definitiva si existeix, si no la provisional.
     * Un PQ a la nota final indica que la nota encara és provisional, de manera que
     * en aquest cas preval la nota provisional (si n'hi ha) sobre el PQ.
     * @param {Object} subject Mòdul amb `final` i, opcionalment, `provisional`
     * @returns {{value: *, provisional: boolean}|null} null si no hi ha cap nota
     */
    obtéNotaEfectiva(subject) {
        const téFinal = !this.isNull(subject?.final);
        const téProvisional = !this.isNull(subject?.provisional);
        if (!téFinal && !téProvisional) return null;

        const ésPQ = téFinal && this.parseVal(subject.final) === 'PQ';
        const ésProvisional = téProvisional && (!téFinal || ésPQ);

        return { value: ésProvisional ? subject.provisional : subject.final, provisional: ésProvisional };
    }

    parseVal(v) {
        const interpretada = this.notaValueHelper.interpretaNota(v);
        if (interpretada.tipus === 'empty' || interpretada.tipus === 'unknown') return null;
        return interpretada.valor;
    }

    isNull(v) {
        return this.notaValueHelper.ésBuit(v);
    }

    scoreClass(v) {
        if (this.isNull(v)) return 'fail';
        const parsed = this.parseVal(v);
        if (parsed === null) return 'fail';
        if (parsed === 'PDT') return 'pdt';
        if (parsed === 'PQ') return 'pass';
        return this.notaValueHelper.ésResultatSuperat(parsed) ? 'pass' : 'fail';
    }

    displayVal(v) {
        if (this.isNull(v)) return 'NA';
        const parsed = this.parseVal(v);
        if (parsed === null) return 'NA';
        return String(parsed);
    }

    finalClass(v) {
        if (this.isNull(v)) return 'na';
        const parsed = this.parseVal(v);
        if (parsed === null) return 'na';
        if (parsed === 'NA') return 'fail';
        if (parsed === 'PDT') return 'warn';
        if (parsed === 'PQ') return 'warn';
        return this.notaValueHelper.ésResultatSuperat(parsed) ? 'pass' : 'fail';
    }
}
