import { JSDOM } from 'jsdom';
import { describe, test, expect, beforeEach, afterEach } from '@jest/globals';
import { VisualitzadorRenderer } from '../src/visualitzador/VisualitzadorRenderer.js';

describe('VisualitzadorRenderer', () => {
    beforeEach(() => {
        const dom = new JSDOM('<!doctype html><html><body></body></html>');
        global.window = dom.window;
        global.document = dom.window.document;
    });

    afterEach(() => {
        delete global.window;
        delete global.document;
    });

    test('hauria de renderitzar taula, resum, colors i llista de recuperació', () => {
        const renderer = new VisualitzadorRenderer();
        const node = renderer.renderStudent({
            id: '1',
            nom: 'Cognom, Nom',
            subjects: [
                { code: 'M01', name: 'Mòdul aprovat ¬(M01)', final: 6, provisional: 8, ras: [{ key: '01RA', raw: 6 }] },
                { code: 'M02', name: 'Mòdul suspès', final: 4, ras: [{ key: '01RA', raw: 'NA' }] },
            ],
        });

        expect(node.querySelector('.ptv-student-name').textContent).toBe('Cognom, Nom');
        expect(node.querySelector('.ptv-main-grid > .ptv-table-scroll .ptv-subjects-table')).not.toBeNull();
        expect(node.querySelectorAll('.ptv-subjects-table tbody tr')).toHaveLength(2);
        expect(node.querySelector('.ptv-subj-code').textContent).toBe('M01');
        expect(node.querySelector('.ptv-subj-label').textContent).toBe('Mòdul aprovat');
        expect(node.querySelector('.ptv-ra-pill.pass').textContent).toBe('6');
        expect(node.querySelector('.ptv-provisional-pill').textContent).toBe('8');
        expect(node.querySelector('.ptv-ra-pill.fail').textContent).toBe('NA');
        expect(node.querySelector('.ptv-recover-chip').textContent).toBe('Mòdul suspès');
        expect(node.textContent).toContain('A recuperar');
        expect(node.querySelector('.ptv-summary-card').getAttribute('aria-labelledby')).toBe('ptv-summary-ra-title');
        expect(node.querySelector('#ptv-summary-ra-title').tagName).toBe('H2');
        expect(node.querySelector('#ptv-summary-modules-title').classList.contains('ptv-section-title--spaced')).toBe(true);
        expect(node.querySelector('[data-action="download-pdf"]')).not.toBeNull();
    });

    test('hauria de renderitzar la columna EM abans de RA01 si hi ha algun RA 01EM', () => {
        const renderer = new VisualitzadorRenderer();
        const node = renderer.renderStudent({
            id: '2',
            nom: 'Nom EM',
            subjects: [
                { code: 'M01', name: 'Mòdul 1', final: 6, ras: [{ key: '01EM', raw: 'PDT' }, { key: '01RA', raw: 6 }] },
                { code: 'M02', name: 'Mòdul 2', final: 5, ras: [{ key: '01RA', raw: 5 }] }
            ],
        });

        const headers = Array.from(node.querySelectorAll('.ptv-subjects-table thead th')).map(th => th.textContent);
        expect(headers).toEqual(['Mòdul', 'EM', 'RA01', 'Nota provisional', 'Total']);

        const rows = node.querySelectorAll('.ptv-subjects-table tbody tr');
        expect(rows).toHaveLength(2);

        // First row: M01
        const cells1 = Array.from(rows[0].querySelectorAll('td'));
        expect(cells1[1].querySelector('.ptv-ra-pill').textContent).toBe('PDT'); // EM column
        expect(cells1[2].querySelector('.ptv-ra-pill').textContent).toBe('6'); // RA01 column
        expect(cells1[3].querySelector('.ptv-provisional-pill').textContent).toBe('·'); // provisional column

        // Second row: M02
        const cells2 = Array.from(rows[1].querySelectorAll('td'));
        expect(cells2[1].querySelector('.ptv-ra-pill').textContent).toBe('·'); // EM column is empty
        expect(cells2[2].querySelector('.ptv-ra-pill').textContent).toBe('5'); // RA01 column
    });

    test('hauria de mostrar CV i XM sense convertir-los a NA ni recuperació', () => {
        const renderer = new VisualitzadorRenderer();
        const node = renderer.renderStudent({
            id: '3',
            nom: 'Alumna especial',
            subjects: [
                { code: 'M01', name: 'Mòdul convalidat', final: 'CV', ras: [{ key: '01RA', raw: 'CV' }] },
                { code: 'M02', name: 'Mòdul exempt', final: 'XM', ras: [{ key: '01RA', raw: 'XM' }] },
            ],
        });

        expect(Array.from(node.querySelectorAll('.ptv-total-pill')).map(pill => pill.textContent)).toEqual(['CV', 'XM']);
        expect(Array.from(node.querySelectorAll('.ptv-ra-pill.pass')).map(pill => pill.textContent)).toEqual(['CV', 'XM']);
        expect(node.querySelector('.ptv-recover-card')).toBeNull();
        expect(Array.from(node.querySelectorAll('.ptv-total-pill, .ptv-ra-pill')).map(pill => pill.textContent)).not.toContain('NA');
    });

    test('hauria de mostrar la nota provisional al total quan la final és PQ o no n’hi ha', () => {
        const renderer = new VisualitzadorRenderer();
        const node = renderer.renderStudent({
            id: '4',
            nom: 'Alumne PQ',
            subjects: [
                { code: 'M01', name: 'Mòdul PQ aprovat', final: 'PQ', provisional: 7, ras: [] },
                { code: 'M02', name: 'Mòdul PQ suspès', final: 'PQ', provisional: 3, ras: [] },
                { code: 'M03', name: 'Mòdul PQ sense provisional', final: 'PQ', ras: [] },
                { code: 'M04', name: 'Mòdul només provisional', final: '', provisional: 6, ras: [{ key: '01RA', raw: 6 }] },
                { code: 'M05', name: 'Mòdul definitiu', final: 8, provisional: 5, ras: [] },
            ],
        });
        const totals = Array.from(node.querySelectorAll('.ptv-total-pill'));

        expect(totals.map(pill => pill.textContent)).toEqual(['7', '3', 'PQ', '6', '8']);
        expect(totals.map(pill => pill.classList.contains('prov'))).toEqual([true, true, false, true, false]);
        expect(totals[0].classList.contains('pass')).toBe(true);
        expect(totals[1].classList.contains('fail')).toBe(true);
        expect(totals[2].classList.contains('warn')).toBe(true);
        expect(totals[0].title).toBe('Nota provisional');
        expect(renderer.calculaResum({ subjects: [
            { code: 'M01', name: 'A', final: 'PQ', provisional: 7, ras: [] },
            { code: 'M02', name: 'B', final: 'PQ', provisional: 3, ras: [] },
            { code: 'M03', name: 'C', final: 'PQ', ras: [] },
        ] })).toMatchObject({ matApproved: 1, matFailed: 1, matPdt: 1, matRecover: ['B'] });
        expect(node.querySelector('.ptv-recover-chip').textContent).toBe('Mòdul PQ suspès');
    });
});
