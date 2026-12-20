import { JSDOM } from 'jsdom';
import { jest, describe, test, expect, afterEach } from '@jest/globals';
import { MateriaApplier } from '../src/materia/MateriaApplier.js';

describe('MateriaApplier', () => {
    afterEach(() => {
        delete global.document;
        delete global.Event;
    });

    test('hauria de traduir P i p com a Pendent', () => {
        const applier = new MateriaApplier({ log: jest.fn(), warn: jest.fn() });

        expect(applier.tradueixNotes('P p')).toEqual(['PDT', 'PDT']);
    });

    test('hauria de traduir . i X com a blanc', () => {
        const applier = new MateriaApplier({ log: jest.fn(), warn: jest.fn() });

        expect(applier.tradueixNotes('. X')).toEqual(['', '']);
    });

    test('hauria de retornar null si hi ha un valor invàlid', () => {
        const applier = new MateriaApplier({ log: jest.fn(), warn: jest.fn() });

        expect(applier.tradueixNotes('9 abc')).toBeNull();
        expect(applier.tradueixNotes('9,0\tzz')).toBeNull();
    });

    test('hauria de conservar les cel·les buides finals d\'un paste amb tabs', () => {
        const applier = new MateriaApplier({ log: jest.fn(), warn: jest.fn() });

        // Fila d\'Excel: 9,0 a la primera cel·la i 4 cel·les buides (5 RAs en total)
        expect(applier.tradueixNotes('9,0\t\t\t\t')).toEqual(['A9', null, null, null, null]);
    });

    test('hauria de tractar els tabs del mig com a cel·les buides', () => {
        const applier = new MateriaApplier({ log: jest.fn(), warn: jest.fn() });

        expect(applier.tradueixNotes('8,0\t\t7,0')).toEqual(['A8', null, 'A7']);
    });

    test('aplicaNotesARAs hauria de saltar les cel·les buides (null) i no tocar la RA', () => {
        const dom = new JSDOM(`
            <table>
                <tr class="alturallistat"><td>MAT_RA1</td><td><select><option value=""></option><option value="string:A9"></option></select></td></tr>
                <tr class="alturallistat"><td>MAT_RA2</td><td><select><option value=""></option><option value="string:A8"></option></select></td></tr>
            </table>
        `);
        global.document = dom.window.document;
        global.Event = dom.window.Event;

        const applier = new MateriaApplier({ log: jest.fn(), warn: jest.fn() });
        const selects = document.querySelectorAll('select');
        selects[1].value = 'string:A8'; // valor preexistent que s'ha de conservar

        applier.aplicaNotesARAs(['MAT_RA1', 'MAT_RA2'], ['A9', null]);

        expect(selects[0].value).toBe('string:A9');
        expect(selects[1].value).toBe('string:A8'); // cel·la buida: no s'ha tocat
    });

    test('aplicaNotesARAs hauria de netejar la RA quan el valor és blanc ("")', () => {
        const dom = new JSDOM(`
            <table>
                <tr class="alturallistat"><td>MAT_RA1</td><td><select><option value=""></option><option value="string:A9"></option></select></td></tr>
            </table>
        `);
        global.document = dom.window.document;
        global.Event = dom.window.Event;

        const applier = new MateriaApplier({ log: jest.fn(), warn: jest.fn() });
        const select = document.querySelector('select');
        select.value = 'string:A9';

        applier.aplicaNotesARAs(['MAT_RA1'], ['']);

        expect(select.value).toBe('');
    });

    test('aplicaNotesARAs hauria d\'ignorar l\'aplicació si les mides no coincideixen', () => {
        const dom = new JSDOM(`
            <table>
                <tr class="alturallistat"><td>MAT_RA1</td><td><select><option value=""></option><option value="string:A9"></option></select></td></tr>
            </table>
        `);
        global.document = dom.window.document;
        global.Event = dom.window.Event;

        const logger = { log: jest.fn(), warn: jest.fn() };
        const applier = new MateriaApplier(logger);
        const select = document.querySelector('select');
        select.value = 'string:A9';

        // Sense tabs: entrada més curta que les RAs → ha de continuar rebutjant
        applier.aplicaNotesARAs(['MAT_RA1', 'MAT_RA2'], ['A10']);

        expect(select.value).toBe('string:A9');
        expect(logger.warn).toHaveBeenCalledWith('MateriaApplier → la mida de valors no coincideix amb els RAs');
    });
});
