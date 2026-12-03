import { JSDOM } from 'jsdom';
import { describe, test, expect, beforeEach, afterEach, jest } from '@jest/globals';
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
        expect(headers.map(th => th.textContent)).toEqual(['Alumne ▲', 'M01Mòdul 1', 'M02Mòdul 2', 'Aprovats', 'Suspesos']);
        expect(headers[1].querySelector('button').title).toBe('Ordena per nota de M01 — Mòdul 1');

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
        expect(node.querySelector('.ptv-grup-legend').textContent).toContain('Suspès (cantonada marcada)');
        expect(node.querySelector('.ptv-grup-title').textContent).toBe('Panell sessió d’avaluació');
    });

    test('hauria d’exposar l’índex de l’alumne per obrir-ne el detall', () => {
        const buttons = Array.from(node.querySelectorAll('[data-action="open-student"]'));

        expect(buttons.map(button => button.dataset.index)).toEqual(['0', '1']);
        expect(buttons.every(button => button.type === 'button')).toBe(true);
    });

    test('hauria de renderitzar el dashboard resum sota la taula sense notes de RA', () => {
        const dashboard = node.querySelector('.ptv-grup-dashboard');

        expect(Array.from(node.children).map(child => child.className)).toEqual([
            'ptv-grup-title', 'ptv-grup-dashboard', 'ptv-grup-notes', 'ptv-grup-textos', 'ptv-grup-popover',
        ]);
        expect(Array.from(node.querySelector('.ptv-grup-notes').children).map(child => child.className)).toEqual([
            'ptv-section-title', 'ptv-grup-toolbar', 'ptv-grup-scroll', 'ptv-grup-legend',
        ]);
        expect(node.querySelector('#ptv-grup-notes-title').textContent).toBe('Notes');
        expect(Array.from(dashboard.children).map(child => child.className)).toEqual([
            'ptv-section-title', 'ptv-grup-cards', 'ptv-grup-panels',
        ]);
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
        expect(Array.from(statRows[0].children).slice(0, 9).map(cell => cell.textContent))
            .toEqual(['M01Mòdul 1', '2', '1', '2', '0', '0', '100%', '7,0', '7,0']);
        expect(statRows[0].querySelector('.ptv-grup-bar span').style.width).toBe('100%');
        expect(Array.from(statRows[1].children).slice(0, 9).map(cell => cell.textContent))
            .toEqual(['M02Mòdul 2', '1', '0', '0', '1', '0', '0%', '4,0', '4,0']);
        expect(Array.from(dashboard.querySelectorAll('.ptv-grup-stats-table thead th')).map(th => th.textContent)).toEqual([
            'Mòdul ▲', 'Notes', 'Provisionals', 'Aprovats', 'Suspesos', 'Pendents', '% aprovats', 'Mitjana', 'Mediana', 'Distribució de notes',
        ]);
        const panels = dashboard.querySelector('.ptv-grup-panels').children;
        expect(panels[0].querySelector('.ptv-grup-stats-table')).not.toBeNull();
        expect(Array.from(panels[1].querySelectorAll('.ptv-grup-trams .ptv-grup-tram')).map(tram => tram.textContent)).toEqual([
            '1Cap mòdul suspès', '11 mòdul suspès', '02 mòduls suspesos', '03 o més mòduls suspesos',
        ]);
        expect(dashboard.textContent).not.toContain('RA');
        expect(dashboard.textContent).toContain('Alumnes segons mòduls suspesos');
    });

    test('hauria de dibuixar la distribució de notes de cada mòdul amb una barra per nota', () => {
        const charts = node.querySelectorAll('.ptv-grup-stats-table .ptv-grup-dist');
        const bars = Array.from(charts[0].querySelectorAll('.ptv-grup-dist-bar'));

        expect(charts).toHaveLength(2);
        expect(Array.from(charts[0].querySelectorAll('.ptv-grup-dist-x')).map(x => x.textContent))
            .toEqual(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
        expect(bars.map(bar => bar.dataset.count)).toEqual(['0', '0', '0', '0', '0', '0', '1', '0', '1', '0', '0']);
        expect(bars[6].style.height).toBe('40px');
        expect(bars[5].style.height).toBe('0px');
        expect(bars[6].classList.contains('pass')).toBe(true);
        expect(bars[4].classList.contains('fail')).toBe(true);
        expect(bars[6].parentElement.title).toBe('Nota 6: 1 alumne');
        expect(bars[5].parentElement.classList.contains('llindar')).toBe(true);
        expect(charts[0].querySelectorAll('.llindar')).toHaveLength(1);
        expect(charts[0].getAttribute('aria-label')).toBe('Alumnes per nota — 6: 1, 8: 1');
    });

    test('hauria d’ordenar la taula de mòduls per mòdul, % aprovats i mitjana', () => {
        node = new VisualitzadorGrupRenderer().renderGrup([
            {
                id: '1',
                nom: 'A',
                subjects: [
                    { code: 'M01', name: 'Mòdul 1', final: 5, ras: [] },
                    { code: 'M02', name: 'Mòdul 2', final: 4, ras: [] },
                    { code: 'M03', name: 'Mòdul 3', final: 9, ras: [] },
                    { code: 'M04', name: 'Mòdul 4', final: '', ras: [{ key: '01RA', raw: 5 }] },
                ],
            },
            { id: '2', nom: 'B', subjects: [{ code: 'M01', name: 'Mòdul 1', final: 3, ras: [] }] },
        ]);
        const codis = () => Array.from(node.querySelectorAll('.ptv-grup-stats-table tbody .ptv-grup-mod-code'))
            .map(code => code.textContent);
        const botó = key => node.querySelector(`.ptv-grup-sort-btn[data-sort="${key}"]`);

        expect(codis()).toEqual(['M01', 'M02', 'M03', 'M04']);
        expect(botó('code').textContent).toBe('Mòdul ▲');
        expect(botó('code').parentElement.getAttribute('aria-sort')).toBe('ascending');

        botó('code').click();
        expect(codis()).toEqual(['M04', 'M03', 'M02', 'M01']);
        expect(botó('code').textContent).toBe('Mòdul ▼');

        botó('passRate').click();
        expect(codis()).toEqual(['M03', 'M01', 'M02', 'M04']);
        expect(botó('passRate').textContent).toBe('% aprovats ▼');
        expect(botó('code').textContent).toBe('Mòdul');
        expect(botó('code').parentElement.hasAttribute('aria-sort')).toBe(false);

        botó('passRate').click();
        expect(codis()).toEqual(['M02', 'M01', 'M03', 'M04']);

        botó('average').click();
        expect(codis()).toEqual(['M03', 'M01', 'M02', 'M04']);
        expect(botó('average').parentElement.getAttribute('aria-sort')).toBe('descending');

        botó('average').click();
        expect(codis()).toEqual(['M01', 'M02', 'M03', 'M04']);

        botó('median').click();
        expect(codis()).toEqual(['M03', 'M01', 'M02', 'M04']);
        expect(botó('median').textContent).toBe('Mediana ▼');
    });

    test('hauria de mostrar un popup amb els alumnes només a Aprovats, Suspesos i Pendents', () => {
        document.body.appendChild(node);
        const popover = node.querySelector('.ptv-grup-popover');
        const rows = node.querySelectorAll('.ptv-grup-stats-table tbody tr');
        const aprovats = rows[0].querySelector('[data-popover="approved"]');
        const suspesos = rows[1].querySelector('[data-popover="failed"]');

        expect(node.querySelectorAll('.ptv-grup-count-btn')).toHaveLength(2);
        expect(rows[0].querySelector('[data-popover="failed"]')).toBeNull();
        expect(popover.classList.contains('open')).toBe(false);

        aprovats.dispatchEvent(new window.MouseEvent('mouseenter'));
        expect(popover.classList.contains('open')).toBe(true);
        expect(popover.querySelector('.ptv-grup-popover-title').textContent).toBe('M01 · Aprovats (2)');
        expect(Array.from(popover.querySelectorAll('li')).map(li => li.textContent)).toEqual(['Alumna, A8', 'Alumne, B6']);

        aprovats.dispatchEvent(new window.MouseEvent('mouseleave'));
        expect(popover.classList.contains('open')).toBe(false);

        suspesos.focus();
        expect(popover.classList.contains('open')).toBe(true);
        expect(popover.querySelector('.ptv-grup-popover-title').textContent).toBe('M02 · Suspesos (1)');
        expect(Array.from(popover.querySelectorAll('li')).map(li => li.textContent)).toEqual(['Alumna, A4']);

        suspesos.blur();
        expect(popover.classList.contains('open')).toBe(false);
    });

    test('hauria d’ordenar la taula d’alumnes per nom, per aprovats (menys suspesos primer) i per suspesos', () => {
        const subjects = notes => notes.map((final, i) => ({ code: `M0${i + 1}`, name: `Mòdul ${i + 1}`, final, ras: [] }));
        node = new VisualitzadorGrupRenderer().renderGrup([
            { id: '1', nom: 'Anna', subjects: subjects([3, 4, 5]) },
            { id: '2', nom: 'Bernat', subjects: subjects([6, 7, 8]) },
            { id: '3', nom: 'Carla', subjects: subjects([2, 9, 9]) },
            { id: '4', nom: 'David', subjects: subjects([6, 'PDT', 'PDT']) },
        ]);
        const noms = () => Array.from(node.querySelectorAll('.ptv-grup-table tbody .ptv-grup-student-btn'))
            .map(button => button.textContent);
        const botó = key => node.querySelector(`.ptv-grup-table .ptv-grup-sort-btn[data-sort="${key}"]`);

        expect(noms()).toEqual(['Anna', 'Bernat', 'Carla', 'David']);
        expect(botó('nom').parentElement.classList.contains('ptv-grup-th-student')).toBe(true);

        botó('nom').click();
        expect(noms()).toEqual(['David', 'Carla', 'Bernat', 'Anna']);
        expect(botó('nom').textContent).toBe('Alumne ▼');

        botó('approved').click();
        expect(noms()).toEqual(['Bernat', 'David', 'Carla', 'Anna']);
        expect(botó('approved').textContent).toBe('Aprovats ▲');
        expect(botó('nom').textContent).toBe('Alumne');

        botó('approved').click();
        expect(noms()).toEqual(['Anna', 'Carla', 'David', 'Bernat']);

        botó('failed').click();
        expect(noms()).toEqual(['Anna', 'Carla', 'Bernat', 'David']);
        expect(botó('failed').parentElement.getAttribute('aria-sort')).toBe('descending');

        botó('failed').click();
        expect(noms()).toEqual(['Bernat', 'David', 'Carla', 'Anna']);

        expect(node.querySelector('[data-action="open-student"][data-index="0"]').textContent).toBe('Anna');
    });

    test('hauria d’ordenar la taula d’alumnes per la nota de cada mòdul deixant al final qui no té nota numèrica', () => {
        node = new VisualitzadorGrupRenderer().renderGrup([
            { id: '1', nom: 'Anna', subjects: [{ code: 'M01', name: 'Mòdul 1', final: 5, ras: [] }, { code: 'M02', name: 'Mòdul 2', final: 9, ras: [] }] },
            { id: '2', nom: 'Bernat', subjects: [{ code: 'M01', name: 'Mòdul 1', final: 'PQ', provisional: '8', ras: [] }] },
            { id: '3', nom: 'Carla', subjects: [{ code: 'M01', name: 'Mòdul 1', final: 'PDT', ras: [] }, { code: 'M02', name: 'Mòdul 2', final: 3, ras: [] }] },
            { id: '4', nom: 'David', subjects: [{ code: 'M01', name: 'Mòdul 1', final: 6, ras: [] }, { code: 'M02', name: 'Mòdul 2', final: 3, ras: [] }] },
        ]);
        const noms = () => Array.from(node.querySelectorAll('.ptv-grup-table tbody .ptv-grup-student-btn'))
            .map(button => button.textContent);
        const botó = code => node.querySelector(`.ptv-grup-table .ptv-grup-sort-btn[data-sort="mòdul:${code}"]`);

        expect(botó('M01').title).toBe('Ordena per nota de M01 — Mòdul 1');

        botó('M01').click();
        expect(noms()).toEqual(['Bernat', 'David', 'Anna', 'Carla']);
        expect(botó('M01').textContent).toBe('M01Mòdul 1 ▼');
        expect(botó('M01').parentElement.getAttribute('aria-sort')).toBe('descending');

        botó('M01').click();
        expect(noms()).toEqual(['Anna', 'David', 'Bernat', 'Carla']);

        botó('M02').click();
        expect(noms()).toEqual(['Anna', 'Carla', 'David', 'Bernat']);
        expect(botó('M01').textContent).toBe('M01Mòdul 1');
    });

    test('hauria de filtrar els alumnes amb mòduls suspesos o pendents i mantenir el filtre en ordenar', () => {
        node = new VisualitzadorGrupRenderer().renderGrup([
            { id: '1', nom: 'Anna', subjects: [{ code: 'M01', name: 'Mòdul 1', final: 7, ras: [] }] },
            { id: '2', nom: 'Bernat', subjects: [{ code: 'M01', name: 'Mòdul 1', final: 3, ras: [] }] },
            { id: '3', nom: 'Carla', subjects: [{ code: 'M01', name: 'Mòdul 1', final: 'PDT', ras: [] }] },
            { id: '4', nom: 'David', subjects: [{ code: 'M01', name: 'Mòdul 1', final: 'PQ', provisional: 9, ras: [] }] },
        ]);
        const visibles = () => Array.from(node.querySelectorAll('.ptv-grup-table tbody tr'))
            .filter(tr => !tr.hidden)
            .map(tr => tr.querySelector('.ptv-grup-student-btn').textContent);
        const checkbox = node.querySelector('.ptv-grup-filter input[type="checkbox"]');
        const recompte = node.querySelector('.ptv-grup-filter-count');

        expect(node.querySelector('.ptv-grup-filter label').textContent).toBe(' Només alumnes amb mòduls suspesos o pendents');
        expect(visibles()).toEqual(['Anna', 'Bernat', 'Carla', 'David']);
        expect(recompte.textContent).toBe('4 de 4 alumnes');

        checkbox.checked = true;
        checkbox.dispatchEvent(new window.Event('change'));
        expect(visibles()).toEqual(['Bernat', 'Carla']);
        expect(recompte.textContent).toBe('2 de 4 alumnes');

        node.querySelector('.ptv-grup-table .ptv-grup-sort-btn[data-sort="nom"]').click();
        expect(visibles()).toEqual(['Carla', 'Bernat']);

        checkbox.checked = false;
        checkbox.dispatchEvent(new window.Event('change'));
        expect(visibles()).toEqual(['David', 'Carla', 'Bernat', 'Anna']);
    });

    test('hauria d’oferir una caixa de text amb el resum general del grup', () => {
        const caixa = node.querySelector('textarea[data-copy="resum"]');

        expect(caixa.readOnly).toBe(true);
        expect(caixa.value.split('\n')).toEqual([
            'Resum general del grup',
            'Alumnes: 2',
            'Mòduls: 2',
            'Notes posades: 3 (2 definitives, 1 provisionals)',
            'Aprovades: 2 (67%)',
            'Suspeses: 1',
            'Pendents: 0',
            'Nota mitjana: 6,0',
            '',
            'Alumnes segons mòduls suspesos',
            '- Cap mòdul suspès: 1',
            '- 1 mòdul suspès: 1',
            '- 2 mòduls suspesos: 0',
            '- 3 o més mòduls suspesos: 0',
            '',
            'Resultats per mòdul',
            '- M01 Mòdul 1: 2 aprovats, 0 suspesos, 0 pendents; 100% aprovats; mitjana 7,0',
            '- M02 Mòdul 2: 0 aprovats, 1 suspesos, 0 pendents; 0% aprovats; mitjana 4,0',
        ]);
        expect(node.querySelector('[data-action="copy"][data-target="resum"]')).not.toBeNull();
    });

    test('hauria de llistar els alumnes amb 8 o més a tots els mòduls per mitjana descendent, amb el títol copiable', () => {
        const subjects = notes => notes.map((final, i) => ({ code: `M0${i + 1}`, name: `Mòdul ${i + 1}`, final, ras: [] }));
        node = new VisualitzadorGrupRenderer().renderGrup([
            { id: '1', nom: 'Anna', subjects: subjects([9, 9]) },
            { id: '2', nom: 'Bernat', subjects: subjects([10, 7]) },
            { id: '5', nom: 'Emma', subjects: subjects([8, 'PQ']) },
            { id: '3', nom: 'Carla', subjects: subjects([10, 9.5]) },
            { id: '4', nom: 'David', subjects: subjects([10, 'PDT']) },
        ]);
        const títol = node.querySelector('input[data-copy="felicitació"]');

        expect(títol.readOnly).toBe(true);
        expect(títol.value).toBe('L’equip docent et felicita pels bons resultats acadèmics durant aquest trimestre.');
        expect(node.querySelector('[data-action="copy"][data-target="felicitació"]')).not.toBeNull();
        expect(node.querySelector('textarea[data-copy="destacats"]').value).toBe('Carla — 2 mòduls, mitjana 9,75\nAnna — 2 mòduls, mitjana 9,00\nEmma — 1 mòdul, mitjana 8,00');
        expect(node.querySelector('.ptv-grup-textos').textContent).toContain('Alumnes amb 8 o més a tots els mòduls (3)');
    });

    test('hauria d’indicar-ho quan cap alumne té 8 o més a tots els mòduls', () => {
        expect(node.querySelector('textarea[data-copy="destacats"]').value).toBe('Cap alumne compleix el criteri.');
    });

    test('hauria de copiar el contingut de la caixa al porta-retalls en clicar el botó', async () => {
        const writeText = jest.fn().mockResolvedValue();
        Object.defineProperty(global, 'navigator', { value: { clipboard: { writeText } }, configurable: true });
        const botó = node.querySelector('[data-action="copy"][data-target="felicitació"]');

        jest.useFakeTimers();

        try {
            botó.click();
            for (let i = 0; i < 5; i++) await Promise.resolve();

            expect(writeText).toHaveBeenCalledWith(VisualitzadorGrupRenderer.TÍTOL_FELICITACIÓ);
            expect(botó.textContent).toBe('✓ Copiat');

            jest.runAllTimers();
            expect(botó.textContent).toBe('📋 Copia');
        } finally {
            jest.useRealTimers();
            delete global.navigator;
        }
    });

    test('no hauria de deixar que les fletxes dins d’una caixa de text canviïn d’alumne', () => {
        document.body.appendChild(node);
        const onKeyDown = jest.fn();
        document.addEventListener('keydown', onKeyDown);
        const caixa = node.querySelector('textarea[data-copy="resum"]');

        caixa.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
        expect(onKeyDown).not.toHaveBeenCalled();

        caixa.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        expect(onKeyDown).toHaveBeenCalledTimes(1);
    });
});
