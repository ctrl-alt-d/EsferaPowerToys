import { JSDOM } from 'jsdom';
import { describe, test, expect, beforeEach, afterEach } from '@jest/globals';
import { VisualitzadorGrupRenderer } from '../src/visualitzador/VisualitzadorGrupRenderer.js';

describe('VisualitzadorGrupRenderer', () => {
    let node;

    const students = [
        {
            id: '1',
            nom: 'Alumna, A',
            subjects: [
                { code: 'M01', name: 'Mòdul 1 ¬(M01)', final: 8, provisional: 7, ras: [{ key: '01RA', raw: 9 }] },
                { code: 'M02', name: 'Mòdul 2', final: 4, ras: [] },
            ],
        },
        {
            id: '2',
            nom: 'Alumne, B',
            subjects: [
                { code: 'M01', name: 'Mòdul 1 ¬(M01)', final: '', provisional: 6, ras: [] },
            ],
        },
    ];

    beforeEach(() => {
        const dom = new JSDOM('<!doctype html><html><body></body></html>');
        global.window = dom.window;
        global.document = dom.window.document;
        node = new VisualitzadorGrupRenderer().renderGrup(students);
    });

    afterEach(() => {
        delete global.window;
        delete global.document;
    });

    test('hauria de renderitzar els mòduls com a columnes i els alumnes com a files', () => {
        const headers = Array.from(node.querySelectorAll('.ptv-grup-table thead th'));
        expect(headers.map(th => th.textContent)).toEqual(['Alumne', 'M01Mòdul 1', 'M02Mòdul 2', 'Aprovats', 'Suspesos']);
        expect(headers[1].title).toBe('M01 — Mòdul 1');

        const rows = node.querySelectorAll('.ptv-grup-table tbody tr');
        expect(rows).toHaveLength(2);
        expect(rows[0].querySelector('.ptv-grup-student-btn').textContent).toBe('Alumna, A');
        expect(Array.from(rows[0].querySelectorAll('td')).map(td => td.textContent)).toEqual(['8', '4', '1 / 2', '1']);
        expect(Array.from(rows[1].querySelectorAll('td')).map(td => td.textContent)).toEqual(['6', '', '1 / 1', '0']);
        expect(rows[0].querySelector('.ptv-grup-td-count.ok').title).toBe('1 mòduls aprovats de 2 avaluats');
    });

    test('hauria de marcar visualment les notes provisionals i explicar-ho a la llegenda', () => {
        const pills = Array.from(node.querySelectorAll('.ptv-grup-table tbody .ptv-grup-pill'));

        expect(pills.map(pill => pill.dataset.kind)).toEqual(['final', 'final', 'provisional', 'none']);
        expect(pills[0].classList.contains('prov')).toBe(false);
        expect(pills[0].title).toBe('M01: 8 (definitiva; provisional 7)');
        expect(pills[1].classList.contains('fail')).toBe(true);
        expect(pills[2].classList.contains('prov')).toBe(true);
        expect(pills[2].classList.contains('pass')).toBe(true);
        expect(pills[2].title).toBe('M01: 6 (provisional)');
        expect(pills[3].title).toBe('M02: no matriculat');
        expect(node.querySelector('.ptv-grup-legend').textContent).toContain('Nota definitiva');
        expect(node.querySelector('.ptv-grup-legend').textContent).toContain('Nota provisional');
    });

    test('hauria d’exposar l’índex de l’alumne per obrir-ne el detall', () => {
        const buttons = Array.from(node.querySelectorAll('[data-action="open-student"]'));

        expect(buttons.map(button => button.dataset.index)).toEqual(['0', '1']);
        expect(buttons.every(button => button.type === 'button')).toBe(true);
    });

    test('hauria de renderitzar el dashboard resum sota la taula sense notes de RA', () => {
        const dashboard = node.querySelector('.ptv-grup-dashboard');

        expect(node.querySelector('.ptv-grup-scroll').nextElementSibling).toBe(dashboard);
        expect(dashboard.querySelector('#ptv-grup-dashboard-title').textContent).toBe('Resum de resultats');
        expect(Array.from(dashboard.querySelectorAll('.ptv-grup-card')).map(card => card.textContent)).toEqual([
            '2Alumnes',
            '2Mòduls',
            '3Notes posades2 definitives · 1 provisionals',
            '67%Aprovades2 notes',
            '1Suspeses',
            '0Pendents',
            '6,0Nota mitjana',
        ]);

        const statRows = Array.from(dashboard.querySelectorAll('.ptv-grup-stats-table tbody tr'));
        expect(Array.from(statRows[0].children).map(cell => cell.textContent))
            .toEqual(['M01Mòdul 1', '2', '1', '2', '0', '0', '100%', '7,0']);
        expect(statRows[0].querySelector('.ptv-grup-bar span').style.width).toBe('100%');
        expect(Array.from(statRows[1].children).map(cell => cell.textContent))
            .toEqual(['M02Mòdul 2', '1', '0', '0', '1', '0', '0%', '4,0']);
        expect(dashboard.textContent).not.toContain('RA');
        expect(dashboard.textContent).toContain('Alumnes segons mòduls suspesos');
    });
});
