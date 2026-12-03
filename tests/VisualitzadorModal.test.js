import { JSDOM } from 'jsdom';
import { jest, describe, test, expect, beforeEach, afterEach } from '@jest/globals';
import { VisualitzadorModal } from '../src/visualitzador/VisualitzadorModal.js';
import { VisualitzadorRenderer } from '../src/visualitzador/VisualitzadorRenderer.js';
import { VisualitzadorGrupRenderer } from '../src/visualitzador/VisualitzadorGrupRenderer.js';

describe('VisualitzadorModal', () => {
    let modal;
    let pdfExporter;

    beforeEach(() => {
        const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>');
        global.window = dom.window;
        global.document = dom.window.document;
        global.alert = jest.fn();
        pdfExporter = { exporta: jest.fn().mockResolvedValue(undefined) };
        modal = new VisualitzadorModal({ error: jest.fn(), log: jest.fn() }, new VisualitzadorRenderer(), pdfExporter);
    });

    afterEach(() => {
        delete global.window;
        delete global.document;
        delete global.alert;
    });

    const students = [
        { id: '1', nom: 'Alumne 1', subjects: [{ code: 'M01', name: 'Mòdul 1', final: 6, ras: [] }] },
        { id: '2', nom: 'Alumne 2', subjects: [{ code: 'M02', name: 'Mòdul 2', final: 4, ras: [] }] },
    ];

    test('hauria de seleccionar el primer alumne i sincronitzar selector i botons', () => {
        modal.open(students);

        const select = document.querySelector('#ptv-student-select');
        const previous = document.querySelector('[data-action="previous"]');
        const next = document.querySelector('[data-action="next"]');

        expect(select.value).toBe('0');
        expect(document.activeElement).toBe(select);
        expect(previous.disabled).toBe(true);
        expect(next.disabled).toBe(false);
        expect(previous.textContent).toBe('← Anterior (←)');
        expect(next.textContent).toBe('Següent (→)');
        expect(document.body.textContent).toContain('Alumne 1');

        next.click();

        expect(select.value).toBe('1');
        expect(previous.disabled).toBe(false);
        expect(next.disabled).toBe(true);
        expect(document.body.textContent).toContain('Alumne 2');
    });

    test('hauria de navegar amb fletxes respectant els extrems desactivats', () => {
        modal.open(students);

        document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
        expect(document.querySelector('#ptv-student-select').value).toBe('0');

        document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
        expect(document.querySelector('#ptv-student-select').value).toBe('1');
        expect(document.querySelector('[data-action="next"]').disabled).toBe(true);

        document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
        expect(document.querySelector('#ptv-student-select').value).toBe('1');

        document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
        expect(document.querySelector('#ptv-student-select').value).toBe('0');
    });

    test('hauria d’injectar estils del visualitzador amb text gran i selector prou alt', () => {
        modal.open(students);

        const styles = document.querySelector('#ptv-styles').textContent;

        expect(styles).toContain('.ptv-subj-label { font-size:1.4rem; }');
        expect(styles).toContain('.ptv-subj-code { font-size:1.18rem;');
        expect(styles).toContain('#ptv-student-select.ptv-student-select {');
        expect(styles).toContain('height:45px !important;');
        expect(styles).toContain('min-height:45px;');
        expect(styles).not.toContain('height:25px');
        expect(styles).not.toContain('max-height');
        expect(styles).not.toContain('background:var(--ptv-red-dim); border:1px solid var(--ptv-red); color:var(--ptv-red); padding:4px 10px; border-radius:5px; font-size:1.36rem;');
    });

    test('hauria d’injectar estils responsius sense solapament i amb scroll intern', () => {
        modal.open(students);

        const styles = document.querySelector('#ptv-styles').textContent;

        expect(styles).toContain('display:flex; flex-direction:column; width:100vw; height:100vh; height:100dvh; overflow:hidden;');
        expect(styles).toContain('.ptv-student-view { flex:1 1 auto; min-height:0; overflow:auto;');
        expect(styles).toContain('.ptv-main-grid { display:grid; grid-template-columns:minmax(0, 1fr) minmax(280px, 360px);');
        expect(styles).toContain('.ptv-table-scroll { min-width:0; overflow-x:auto; }');
        expect(styles).toContain('.ptv-right-col { display:flex; flex-direction:column; gap:12px; min-width:0; position:sticky; top:16px; }');
        expect(styles).toContain('@media (max-width:1500px) { .ptv-main-grid { grid-template-columns:1fr; } .ptv-right-col { position:static; display:grid; grid-template-columns:repeat(2, minmax(0, 1fr));');
        expect(styles).toContain('@media (max-width:900px) { .ptv-right-col { grid-template-columns:1fr; } .ptv-td-name { min-width:160px; max-width:220px; } }');
        expect(styles).toContain('@media (max-width:700px)');
        expect(styles).toContain('#ptv-student-select.ptv-student-select { min-width:0; max-width:none; width:100%; }');
    });

    test('hauria d’ajustar la taula en mode PDF perquè totes les columnes siguin visibles', () => {
        modal.open(students);

        const styles = document.querySelector('#ptv-styles').textContent;

        expect(styles).toContain('.ptv-pdf-mode .ptv-table-scroll { overflow:visible; }');
        expect(styles).toContain('.ptv-pdf-mode .ptv-subjects-table { width:100%; min-width:0; table-layout:fixed; }');
        expect(styles).toContain('.ptv-pdf-mode .ptv-subjects-table th:nth-last-child(2), .ptv-pdf-mode .ptv-subjects-table td:nth-last-child(2) { width:76px; }');
        expect(styles).toContain('.ptv-pdf-mode .ptv-ra-pill { width:44px; min-width:44px; height:38px;');
    });

    test('hauria de declarar el modal com a diàleg accessible amb controls etiquetats', () => {
        modal.open(students);

        const overlay = document.querySelector('.ptv-overlay');

        expect(overlay.getAttribute('role')).toBe('dialog');
        expect(overlay.getAttribute('aria-modal')).toBe('true');
        expect(overlay.getAttribute('aria-label')).toBe('Visualitzador de notes dels alumnes');
        expect(document.querySelector('label[for="ptv-student-select"]').textContent).toBe('Alumne');
        expect(document.querySelector('[data-action="previous"]').getAttribute('aria-label')).toBe('Alumne anterior');
        expect(document.querySelector('[data-action="next"]').getAttribute('aria-label')).toBe('Alumne següent');
        expect(document.querySelector('[data-action="close"]').getAttribute('aria-label')).toBe('Tanca el visualitzador');
    });

    test('hauria de renderitzar el context de visualització a la barra superior', () => {
        modal.open(students, 'Visualitzant: Avaluació 2');

        const badge = document.querySelector('.ptv-context-badge');

        expect(badge).not.toBeNull();
        expect(badge.textContent).toBe('Visualitzant: Avaluació 2');
        expect(document.querySelector('.ptv-top-bar').textContent).toContain('Visualitzant: Avaluació 2');
    });

    test('hauria de contenir el focus dins del modal i restaurar-lo en tancar', () => {
        const opener = document.createElement('button');
        opener.textContent = 'Obre visualitzador';
        document.body.appendChild(opener);
        opener.focus();

        modal.open(students);

        const pdf = document.querySelector('[data-action="download-pdf"]');
        expect(pdf).not.toBeNull();
        pdf.focus();
        document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
        const select = document.querySelector('#ptv-student-select');
        expect(document.activeElement).toBe(select);

        select.focus();
        document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true }));
        expect(document.activeElement).toBe(pdf);

        document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        expect(document.activeElement).toBe(opener);
    });

    // Actualment no hi ha avís
    
    // test('hauria de mostrar l’avís de preview amb les limitacions conegudes', () => {
    //     modal.open(students);

    //     const disclaimer = document.querySelector('.ptv-preview-disclaimer');

    //     expect(disclaimer).not.toBeNull();
    //     expect(disclaimer.getAttribute('role')).toBe('status');
    //     expect(disclaimer.textContent).toContain('previsualització');
    //     expect(disclaimer.textContent).toContain('estada en empresa');
    //     expect(disclaimer.textContent).toContain('RA opcionals');
    // });

    describe('amb vista de grup', () => {
        beforeEach(() => {
            modal = new VisualitzadorModal(
                { error: jest.fn(), log: jest.fn() },
                new VisualitzadorRenderer(),
                pdfExporter,
                new VisualitzadorGrupRenderer(),
            );
        });

        test('hauria d’obrir-se amb el resum del grup com a pantalla inicial', () => {
            modal.open(students);

            const select = document.querySelector('#ptv-student-select');

            expect(select.value).toBe('-1');
            expect(select.options[0].textContent).toBe('Panell sessió d’avaluació');
            expect(document.querySelector('.ptv-grup-title').textContent).toBe('Panell sessió d’avaluació');
            expect(document.querySelector('[data-action="overview"]').hidden).toBe(true);
            expect(select.options).toHaveLength(3);
            expect(document.querySelector('.ptv-grup-table')).not.toBeNull();
            expect(document.querySelector('.ptv-grup-dashboard')).not.toBeNull();
            expect(document.querySelector('#powertoys-visualitzador-pdf-target')).toBeNull();
            expect(document.querySelector('[data-action="previous"]').disabled).toBe(true);
            expect(document.querySelector('[data-action="next"]').disabled).toBe(false);
        });

        test('hauria de navegar entre el resum del grup i els alumnes', () => {
            modal.open(students);

            document.querySelector('[data-action="next"]').click();
            expect(document.querySelector('#ptv-student-select').value).toBe('0');
            expect(document.querySelector('.ptv-student-name').textContent).toBe('Alumne 1');
            expect(document.querySelector('.ptv-grup-table')).toBeNull();

            document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
            expect(document.querySelector('#ptv-student-select').value).toBe('-1');
            expect(document.querySelector('.ptv-grup-table')).not.toBeNull();

            document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
            expect(document.querySelector('#ptv-student-select').value).toBe('-1');
        });

        test('hauria d’obrir el detall d’un alumne en clicar-lo a la taula del grup', () => {
            modal.open(students);

            document.querySelector('[data-action="open-student"][data-index="1"]').click();

            const select = document.querySelector('#ptv-student-select');
            expect(select.value).toBe('1');
            expect(document.activeElement).toBe(select);
            expect(document.querySelector('.ptv-student-name').textContent).toBe('Alumne 2');
            expect(pdfExporter.exporta).not.toHaveBeenCalled();
        });

        test('hauria d’oferir un botó per tornar al panell des de la fitxa d’un alumne', () => {
            modal.open(students);
            const overview = document.querySelector('[data-action="overview"]');

            document.querySelector('[data-action="open-student"][data-index="1"]').click();
            expect(overview.hidden).toBe(false);
            expect(overview.textContent).toBe('← Panell');
            expect(overview.getAttribute('aria-label')).toBe('Torna al panell de la sessió d’avaluació');

            overview.click();
            expect(document.querySelector('#ptv-student-select').value).toBe('-1');
            expect(document.querySelector('.ptv-grup-table')).not.toBeNull();
            expect(overview.hidden).toBe(true);
            expect(document.activeElement).toBe(document.querySelector('#ptv-student-select'));
        });

        test('hauria d’excloure del cicle de focus els controls amagats', () => {
            modal.open(students);
            // L'últim control del panell és el darrer botó de copiar dels textos.
            const copyButtons = document.querySelectorAll('.ptv-grup-copy-btn');
            const last = copyButtons[copyButtons.length - 1];

            // El botó «← Panell» està amagat i «Anterior» desactivat: el primer control és el selector.
            last.focus();
            document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));

            expect(document.activeElement).toBe(document.querySelector('#ptv-student-select'));
        });

        test('hauria de fixar la capçalera de la taula de notes i marcar els suspesos sense dependre del color', () => {
            modal.open(students);

            const styles = document.querySelector('#ptv-styles').textContent;

            expect(styles).toContain('.ptv-grup-table thead th { position:sticky; top:0; z-index:2; }');
            expect(styles).toContain('.ptv-grup-scroll { overflow-y:auto; max-block-size:calc(100dvh - 130px);');
            expect(styles).toContain('.ptv-grup-pill.fail::after {');
            expect(styles).toContain('.ptv-grup-dist-bar.fail { background:repeating-linear-gradient(');
            expect(styles).toContain('.ptv-total-pill.prov { background:transparent; border-style:dashed;');
        });

        test('hauria d’injectar els estils de la vista de grup amb les provisionals diferenciades', () => {
            modal.open(students);

            const styles = document.querySelector('#ptv-styles').textContent;

            expect(styles).toContain('.ptv-grup-pill.prov { background:transparent; border-style:dashed;');
            expect(styles).toContain('.ptv-grup-scroll, .ptv-grup-panel-scroll { min-width:0; overflow-x:auto; }');
        });

        test('hauria de mostrar el missatge buit si no hi ha alumnes', () => {
            modal.open([]);

            expect(document.querySelector('.ptv-empty-msg')).not.toBeNull();
            expect(document.querySelector('.ptv-grup-table')).toBeNull();
        });
    });

    test('no hauria de mostrar el botó de tornada al panell si no hi ha vista de grup', () => {
        modal.open(students);

        expect(document.querySelector('[data-action="overview"]')).toBeNull();
    });

    test('hauria de delegar la descàrrega PDF de l’alumne actual', async () => {
        modal.open(students);

        document.querySelector('[data-action="download-pdf"]').click();
        await Promise.resolve();

        expect(pdfExporter.exporta).toHaveBeenCalledWith(
            document.querySelector('#powertoys-visualitzador-pdf-target'),
            'Alumne 1',
        );
    });
});
