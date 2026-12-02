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

    constructor(valueHelper = new VisualitzadorModelBuilder()) {
        this.valueHelper = valueHelper;
    }

    /**
     * Converteix la llista d'alumnes del visualitzador en el model de grup.
     * @param {Array<Object>} students Alumnes tal com els genera VisualitzadorModelBuilder
     * @returns {{modules: Array<Object>, rows: Array<Object>, moduleStats: Array<Object>, totals: Object}}
     */
    construeixModelGrup(students) {
        const llista = students || [];
        const modules = this.obtéMòduls(llista);
        const rows = llista.map((student, index) => this.construeixFila(student, index, modules));
        const moduleStats = modules.map((module, columna) =>
            this.calculaResumMòdul(module, rows.map(row => row.cells[columna])));

        return { modules, rows, moduleStats, totals: this.calculaTotals(rows, modules) };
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
     * Resol la nota efectiva d'un mòdul: la definitiva si existeix, si no la provisional.
     * Un PQ a la nota final indica que la nota encara és provisional, de manera que
     * en aquest cas es mostra la nota provisional (si n'hi ha) en lloc del PQ.
     */
    construeixCel·la(subject) {
        if (!subject) {
            return { kind: VisualitzadorGrupModelBuilder.TIPUS_NO_MATRICULAT, value: null, display: '', cls: 'none' };
        }

        const téFinal = !this.valueHelper.isNull(subject.final);
        const téProvisional = !this.valueHelper.isNull(subject.provisional);
        const ésPQ = téFinal && this.valueHelper.parseVal(subject.final) === 'PQ';
        const téDefinitiva = téFinal && !(ésPQ && téProvisional);

        if (!téDefinitiva && !téProvisional) {
            return { kind: VisualitzadorGrupModelBuilder.TIPUS_SENSE_NOTA, value: null, display: '·', cls: 'na' };
        }

        const value = téDefinitiva ? subject.final : subject.provisional;
        const cell = {
            kind: téDefinitiva
                ? VisualitzadorGrupModelBuilder.TIPUS_DEFINITIVA
                : VisualitzadorGrupModelBuilder.TIPUS_PROVISIONAL,
            value,
            display: this.valueHelper.displayVal(value),
            cls: this.valueHelper.finalClass(value),
        };
        if (téDefinitiva && téProvisional) cell.provisional = this.valueHelper.displayVal(subject.provisional);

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
    calculaResumMòdul(module, cells) {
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
        };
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
        const valors = cells
            .map(cell => this.valueHelper.parseVal(cell.value))
            .filter(valor => typeof valor === 'number');
        if (valors.length === 0) return null;

        return valors.reduce((suma, valor) => suma + valor, 0) / valors.length;
    }
}
