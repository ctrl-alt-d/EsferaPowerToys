/**
 * Classe encarregada d’aplicar les notes introduïdes als selectors del formulari
 * i disparar els events necessaris perquè el sistema els registri.
 */
export class MateriaApplier {
    /**
     * Constructor de l’applier.
     * @param {PowerToysLogger} logger - Instància del logger per registrar missatges.
     */
    constructor(logger) {
        this.logger = logger;
    }

    /**
     * Converteix el text d’entrada a un array de codis interns de notes.
     * Si el text conté tabs (paste d’una fila d’un full de càlcul) es tracta com a TSV:
     * cada tab separa un camp i els camps buits es conserven com a `null`.
     * @param {string} text - Text separat per tabs (ex: "9,0\\t\\t7,0") o per espais (ex: "9 8,5 6 NA").
     * @returns {string[]|null} Array amb codis (ex: ["A10", "A9", "A7", "NA"]),
     * on `null` dins l’array indica una cel·la buida (no tocar la RA) o null si error.
     */
    tradueixNotes(text) {
        if (!text || typeof text !== 'string') return null;

        const esTsv = text.includes('\t');
        const valors = esTsv
            ? text.split('\t').map(camp => camp.trim())
            : text.trim().replace(/\s+/g, ' ').split(' ');

        let hiHaError = false;
        const traduïdes = valors.map(v => {
            const vNet = v.replace(',', '.').trim().toUpperCase();
            // Cel·la buida d’un paste amb tabs → null (no tocar la RA)
            if (vNet === '') return esTsv ? null : '';
            if (vNet === '.' || vNet === 'X') return '';
            if (/^A(10|[5-9])$|^NA$|^EP$|^PDT$/.test(vNet)) return vNet;
            if (vNet === 'P') return 'PDT';
            if (vNet.startsWith('PENDENT') || vNet === 'NP') return 'PDT';
            const num = parseFloat(vNet);
            if (isNaN(num)) {
                hiHaError = true;
                return null;
            }
            if (num >= 9.5) return 'A10';
            if (num >= 8.5) return 'A9';
            if (num >= 7.5) return 'A8';
            if (num >= 6.5) return 'A7';
            if (num >= 5.5) return 'A6';
            if (num >= 4.5) return 'A5';
            return 'NA';
        });

        if (hiHaError) {
            this.logger.warn('MateriaApplier → error en traduir notes:', valors);
            return null;
        }

        this.logger.log('MateriaApplier → notes traduïdes:', traduïdes);
        return traduïdes;
    }

    /**
     * Aplica les notes traduïdes als RAs corresponents de la matèria.
     * @param {string[]} raCodiList - Llista de codis RA.
     * @param {(string|null)[]} valors - Valors interns (ex: "A10"); `null` = cel·la buida, no tocar la RA.
     * @returns {void}
     */
    aplicaNotesARAs(raCodiList, valors) {
        if (!Array.isArray(valors) || valors.length !== raCodiList.length) {
            this.logger.warn('MateriaApplier → la mida de valors no coincideix amb els RAs');
            return;
        }

        raCodiList.forEach((raCodi, index) => {
            const nota = valors[index];
            if (nota === null || nota === undefined) {
                // Cel·la buida del paste: deixem el valor actual de la RA
                return;
            }
            const valorIntern = nota ? `string:${nota}` : '';
            const td = Array.from(document.querySelectorAll('tr.alturallistat td:first-child'))
                .find(td => td.textContent.trim().replace(/\s/g, '') === raCodi);
            if (!td) {
                this.logger.warn(`MateriaApplier → no trobat td per RA: ${raCodi}`);
                return;
            }
            const row = td.parentElement;
            const select = row.querySelector('select');
            if (!select) {
                this.logger.warn(`MateriaApplier → no trobat select per RA: ${raCodi}`);
                return;
            }
            if (select.disabled) {
                this.logger.warn(`MateriaApplier → select desactivat per RA: ${raCodi}`);
                return;
            }
            if (Array.from(select.options).map(opt => opt.value).includes(valorIntern)) {
                select.value = valorIntern;
                select.dispatchEvent(new Event('change', { bubbles: true }));
                this.logger.log(`MateriaApplier → aplicat ${valorIntern} a ${raCodi}`);
            } else {
                this.logger.warn(`MateriaApplier → valor no vàlid per ${raCodi}: ${valorIntern}`);
            }
        });
    }
}
