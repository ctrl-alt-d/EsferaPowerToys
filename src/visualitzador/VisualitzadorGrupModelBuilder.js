import { VisualitzadorModelBuilder } from './VisualitzadorModelBuilder.js';

/**
 * Construeix el model de la vista de grup: una graella alumnes × mòduls
 * i els indicadors del dashboard resum. No té en compte les notes dels RA.
 */
export class VisualitzadorGrupModelBuilder {
    static TIPUS_DEFINITIVA = 'final';
    static TIPUS_PROVISIONAL = 'provisional';
    static TIPUS_SENSE_NOTA = 'empty';
    static TIPUS_NO_MATRICULAT = 'none';
    /** Nota mínima que cal tenir a tots els mòduls per ser un alumne destacat. */
    static NOTA_DESTACAT = 8;

    constructor(valueHelper = new VisualitzadorModelBuilder()) {
        this.valueHelper = valueHelper;
    }

    /**
     * Converteix la llista d'alumnes del visualitzador en el model de grup.
     * @param {Array<Object>} students Alumnes tal com els genera VisualitzadorModelBuilder
     * @returns {{modules: Array<Object>, rows: Array<Object>, moduleStats: Array<Object>, totals: Object, destacats: Array<Object>}}
     */
    construeixModelGrup(students) {
        const llista = students || [];
        const modules = this.obtéMòduls(llista);
        const rows = llista.map((student, index) => this.construeixFila(student, index, modules));
        const moduleStats = modules.map((module, columna) =>
            this.calculaResumMòdul(module, columna, rows));

        return {
            modules,
            rows,
            moduleStats,
            totals: this.calculaTotals(rows, modules),
            destacats: this.obtéAlumnesDestacats(rows),
        };
    }

    /**
     * Alumnes amb NOTA_DESTACAT o més a tots els mòduls, ordenats per mitjana de més a menys.
     * Cal tenir alguna nota numèrica i cap mòdul suspès ni pendent. Els PQ, els mòduls sense nota
     * i els codis no numèrics superats (convalidacions…) no es tenen en compte.
     * @returns {Array<{index: number, nom: string, modules: number, average: number}>}
     */
    obtéAlumnesDestacats(rows) {
        return rows
            .map(row => {
                const cells = row.cells.filter(cell => this.valueHelper.parseVal(cell.value) !== 'PQ');
                return { row, cells, notes: this.obtéNotesNumèriques(cells) };
            })
            .filter(({ cells, notes }) => {
                const resultats = this.comptaResultats(cells);
                return notes.length > 0
                    && resultats.failed + resultats.pending === 0
                    && notes.every(nota => nota >= VisualitzadorGrupModelBuilder.NOTA_DESTACAT);
            })
            .map(({ row, cells, notes }) => ({
                index: row.index,
                nom: row.nom,
                modules: notes.length,
                average: this.calculaMitjana(cells),
            }))
            .sort((a, b) => b.average - a.average || a.index - b.index);
    }

    /**
     * Obté la unió de mòduls de tots els alumnes ordenada per codi.
     */
    obtéMòduls(students) {
        const mapa = new Map();

        students.forEach(student => {
            (student.subjects || []).forEach(subject => {
                if (mapa.has(subject.code)) return;
                mapa.set(subject.code, {
                    code: subject.code,
                    name: this.normalitzaNomMòdul(subject.name, subject.code),
                });
            });
        });

        return Array.from(mapa.values()).sort((a, b) => String(a.code).localeCompare(String(b.code)));
    }

    /**
     * Elimina el sufix «¬(CODI)» que Esfer@ afegeix al nom dels mòduls.
     */
    normalitzaNomMòdul(name, code) {
        return String(name || code || '').replace(/\s*¬\([^)]*\)\s*$/, '').trim();
    }

    /**
     * Construeix la fila d'un alumne amb una cel·la per mòdul.
     */
    construeixFila(student, index, modules) {
        const perCodi = new Map((student.subjects || []).map(subject => [subject.code, subject]));
        const cells = modules.map(module => this.construeixCel·la(perCodi.get(module.code)));

        return {
            index,
            id: student.id,
            nom: student.nom,
            cells,
            ...this.comptaResultats(cells),
        };
    }

    /**
     * Construeix la cel·la d'un mòdul amb la nota efectiva (vegeu obtéNotaEfectiva):
     * la definitiva si existeix; la provisional si no n'hi ha o si la final és PQ.
     */
    construeixCel·la(subject) {
        if (!subject) {
            return { kind: VisualitzadorGrupModelBuilder.TIPUS_NO_MATRICULAT, value: null, display: '', cls: 'none' };
        }

        const efectiva = this.valueHelper.obtéNotaEfectiva(subject);
        if (!efectiva) {
            return { kind: VisualitzadorGrupModelBuilder.TIPUS_SENSE_NOTA, value: null, display: '·', cls: 'na' };
        }

        const { value } = efectiva;
        const cell = {
            kind: efectiva.provisional
                ? VisualitzadorGrupModelBuilder.TIPUS_PROVISIONAL
                : VisualitzadorGrupModelBuilder.TIPUS_DEFINITIVA,
            value,
            display: this.valueHelper.displayVal(value),
            cls: this.valueHelper.finalClass(value),
        };
        if (!efectiva.provisional && !this.valueHelper.isNull(subject.provisional)) {
            cell.provisional = this.valueHelper.displayVal(subject.provisional);
        }

        return cell;
    }

    /**
     * Compta aprovats, suspesos i pendents d'un conjunt de cel·les.
     */
    comptaResultats(cells) {
        const resultat = { approved: 0, failed: 0, pending: 0 };

        cells.forEach(cell => {
            if (cell.cls === 'pass') resultat.approved++;
            else if (cell.cls === 'fail') resultat.failed++;
            else if (cell.cls === 'warn') resultat.pending++;
        });

        return resultat;
    }

    /**
     * Calcula els indicadors d'un mòdul a partir de la seva columna.
     */
    calculaResumMòdul(module, columna, rows) {
        const cells = rows.map(row => row.cells[columna]);
        const resultats = this.comptaResultats(cells);
        const graded = resultats.approved + resultats.failed + resultats.pending;

        return {
            code: module.code,
            name: module.name,
            graded,
            ...resultats,
            provisional: cells.filter(cell => cell.kind === VisualitzadorGrupModelBuilder.TIPUS_PROVISIONAL).length,
            passRate: this.calculaPercentatge(resultats.approved, graded),
            average: this.calculaMitjana(cells),
            median: this.calculaMediana(cells),
            distribution: this.calculaDistribució(cells),
            alumnes: this.agrupaAlumnesPerResultat(columna, rows),
        };
    }

    /**
     * Llista els alumnes d'un mòdul separats en aprovats, suspesos i pendents, amb la nota mostrada.
     * @returns {{approved: Array<Object>, failed: Array<Object>, pending: Array<Object>}}
     */
    agrupaAlumnesPerResultat(columna, rows) {
        const grups = { approved: [], failed: [], pending: [] };
        const clauPerClasse = { pass: 'approved', fail: 'failed', warn: 'pending' };

        rows.forEach(row => {
            const cell = row.cells[columna];
            const clau = clauPerClasse[cell.cls];
            if (clau) grups[clau].push({ nom: row.nom, nota: cell.display });
        });

        return grups;
    }

    /**
     * Compta quants alumnes tenen cada nota numèrica (arrodonida) de 0 a 10.
     * Els codis no numèrics (PDT, NA, CV…) no hi compten.
     * @returns {Array<number>} Onze posicions: l'índex és la nota
     */
    calculaDistribució(cells) {
        const distribució = new Array(11).fill(0);

        cells.forEach(cell => {
            const valor = this.valueHelper.parseVal(cell.value);
            if (typeof valor !== 'number') return;
            distribució[Math.min(10, Math.max(0, Math.round(valor)))]++;
        });

        return distribució;
    }

    /**
     * Calcula els indicadors globals del grup.
     */
    calculaTotals(rows, modules) {
        const cells = rows.flatMap(row => row.cells);
        const resultats = this.comptaResultats(cells);
        const graded = resultats.approved + resultats.failed + resultats.pending;
        const avaluats = rows.filter(row => row.approved + row.failed + row.pending > 0);

        return {
            students: rows.length,
            modules: modules.length,
            graded,
            ...resultats,
            definitive: cells.filter(cell => cell.kind === VisualitzadorGrupModelBuilder.TIPUS_DEFINITIVA).length,
            provisional: cells.filter(cell => cell.kind === VisualitzadorGrupModelBuilder.TIPUS_PROVISIONAL).length,
            passRate: this.calculaPercentatge(resultats.approved, graded),
            average: this.calculaMitjana(cells),
            distribution: [
                { label: 'Cap mòdul suspès', count: avaluats.filter(row => row.failed === 0).length },
                { label: '1 mòdul suspès', count: avaluats.filter(row => row.failed === 1).length },
                { label: '2 mòduls suspesos', count: avaluats.filter(row => row.failed === 2).length },
                { label: '3 o més mòduls suspesos', count: avaluats.filter(row => row.failed >= 3).length },
            ],
        };
    }

    /**
     * Percentatge arrodonit, o null si no hi ha cap nota.
     */
    calculaPercentatge(part, total) {
        return total > 0 ? Math.round((part / total) * 100) : null;
    }

    /**
     * Mitjana de les notes numèriques, o null si no n'hi ha cap.
     */
    calculaMitjana(cells) {
        const valors = this.obtéNotesNumèriques(cells);
        if (valors.length === 0) return null;

        return valors.reduce((suma, valor) => suma + valor, 0) / valors.length;
    }

    /**
     * Mediana de les notes numèriques, o null si no n'hi ha cap.
     */
    calculaMediana(cells) {
        const valors = this.obtéNotesNumèriques(cells).sort((a, b) => a - b);
        if (valors.length === 0) return null;

        const mig = Math.floor(valors.length / 2);
        return valors.length % 2 === 1 ? valors[mig] : (valors[mig - 1] + valors[mig]) / 2;
    }

    obtéNotesNumèriques(cells) {
        return cells
            .map(cell => this.obtéNotaNumèrica(cell))
            .filter(valor => valor !== null);
    }

    /**
     * Nota numèrica d'una cel·la, o null si no té nota o és un codi (PDT, NA, CV…).
     * @returns {number|null}
     */
    obtéNotaNumèrica(cell) {
        const valor = this.valueHelper.parseVal(cell?.value);
        return typeof valor === 'number' ? valor : null;
    }
}
