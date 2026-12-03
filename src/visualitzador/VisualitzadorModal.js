/**
 * Gestiona l'overlay a pantalla completa del visualitzador.
 */
export class VisualitzadorModal {
    static INDEX_GRUP = -1;

    /**
     * @param {Object} logger
     * @param {Object} renderer Renderitzador de la vista d'un alumne
     * @param {Object} pdfExporter
     * @param {Object|null} grupRenderer Renderitzador de la vista de grup; si no n'hi ha, s'obre directament el primer alumne
     */
    constructor(logger, renderer, pdfExporter, grupRenderer = null) {
        this.logger = logger;
        this.renderer = renderer;
        this.pdfExporter = pdfExporter;
        this.grupRenderer = grupRenderer;
        this.students = [];
        this.currentIndex = 0;
        this.overlay = null;
        this.contextText = '';
        this.previouslyFocusedElement = null;
        this.handleKeyDown = (event) => {
            if (event.key === 'Tab') {
                this.trapFocus(event);
                return;
            }
            if (event.key === 'Escape') this.close();
            if (event.key === 'ArrowLeft') {
                event.preventDefault();
                this.selectIndex(this.currentIndex - 1);
            }
            if (event.key === 'ArrowRight') {
                event.preventDefault();
                this.selectIndex(this.currentIndex + 1);
            }
        };
    }

    /**
     * Índex mínim seleccionable: la vista de grup si està disponible, si no el primer alumne.
     */
    obtéÍndexInicial() {
        return this.grupRenderer ? VisualitzadorModal.INDEX_GRUP : 0;
    }

    /**
     * Obre el modal mostrant la vista de grup o, si no n'hi ha, el primer alumne.
     */
    open(students, contextText = '') {
        this.students = students || [];
        this.contextText = contextText;
        this.currentIndex = this.obtéÍndexInicial();
        this.previouslyFocusedElement = document.activeElement;
        this.injectStyles();
        this.overlay = this.creaOverlay();
        document.body.appendChild(this.overlay);
        document.body.classList.add('ptv-modal-open');
        document.addEventListener('keydown', this.handleKeyDown);
        this.populateSelect();
        this.renderCurrentStudent();
        this.overlay.querySelector('#ptv-student-select').focus();
    }

    close() {
        if (!this.overlay) return;
        document.removeEventListener('keydown', this.handleKeyDown);
        document.body.classList.remove('ptv-modal-open');
        this.overlay.remove();
        this.overlay = null;
        if (this.previouslyFocusedElement?.focus) this.previouslyFocusedElement.focus();
        this.previouslyFocusedElement = null;
    }

    creaOverlay() {
        const overlay = document.createElement('div');
        overlay.className = 'ptv-overlay';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-label', 'Visualitzador de notes dels alumnes');
        overlay.innerHTML = `
            <div class="ptv-top-bar">
                <div class="ptv-brand">Esfera <span>PowerToys</span></div>
                <div class="ptv-context-badge" aria-live="polite"></div>
                <div class="ptv-select-wrap">
                    <label for="ptv-student-select">Alumne</label>
                    <button type="button" class="ptv-nav-btn" data-action="previous" aria-label="Alumne anterior">← Anterior (←)</button>
                    <select class="ptv-student-select" id="ptv-student-select"></select>
                    <button type="button" class="ptv-nav-btn" data-action="next" aria-label="Alumne següent">Següent (→)</button>
                </div>
                <button type="button" class="ptv-close-btn" data-action="close" aria-label="Tanca el visualitzador">× Tanca</button>
            </div>
            <div class="ptv-student-view"></div>
        `;

        overlay.querySelector('.ptv-context-badge').textContent = this.contextText;
        if (this.grupRenderer) {
            const overview = document.createElement('button');
            overview.type = 'button';
            overview.className = 'ptv-nav-btn';
            overview.dataset.action = 'overview';
            overview.setAttribute('aria-label', 'Torna al panell de la sessió d’avaluació');
            overview.textContent = '← Panell';
            overview.addEventListener('click', () => {
                this.selectIndex(VisualitzadorModal.INDEX_GRUP);
                overlay.querySelector('#ptv-student-select').focus();
            });
            overlay.querySelector('.ptv-select-wrap').prepend(overview);
        }
        overlay.querySelector('[data-action="close"]').addEventListener('click', () => this.close());
        overlay.querySelector('[data-action="previous"]').addEventListener('click', () => this.selectIndex(this.currentIndex - 1));
        overlay.querySelector('[data-action="next"]').addEventListener('click', () => this.selectIndex(this.currentIndex + 1));
        overlay.querySelector('#ptv-student-select').addEventListener('change', (event) => this.selectIndex(Number(event.target.value)));
        overlay.querySelector('.ptv-student-view').addEventListener('click', (event) => this.handleStudentViewClick(event));

        return overlay;
    }

    trapFocus(event) {
        if (!this.overlay) return;
        const focusables = Array.from(this.overlay.querySelectorAll(
            'button, select, [href], input, textarea, [tabindex]:not([tabindex="-1"])',
        )).filter(element => !element.disabled && !element.closest('[hidden]'));
        if (focusables.length === 0) {
            event.preventDefault();
            return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
        } else if (!this.overlay.contains(document.activeElement)) {
            event.preventDefault();
            first.focus();
        }
    }

    populateSelect() {
        const select = this.overlay.querySelector('#ptv-student-select');
        select.textContent = '';
        if (this.grupRenderer) {
            const option = document.createElement('option');
            option.value = String(VisualitzadorModal.INDEX_GRUP);
            option.textContent = 'Panell sessió d’avaluació';
            select.appendChild(option);
        }
        this.students.forEach((student, index) => {
            const option = document.createElement('option');
            option.value = String(index);
            option.textContent = student.nom;
            select.appendChild(option);
        });
    }

    selectIndex(index) {
        if (index < this.obtéÍndexInicial() || index >= this.students.length) return;
        this.currentIndex = index;
        this.renderCurrentStudent();
    }

    renderCurrentStudent() {
        if (!this.overlay) return;
        const view = this.overlay.querySelector('.ptv-student-view');
        view.textContent = '';

        if (this.students.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'ptv-empty-msg';
            empty.textContent = 'No hi ha dades d’alumnes per visualitzar.';
            view.appendChild(empty);
            this.updateControls();
            return;
        }

        view.appendChild(this.currentIndex === VisualitzadorModal.INDEX_GRUP
            ? this.grupRenderer.renderGrup(this.students)
            : this.renderer.renderStudent(this.students[this.currentIndex]));
        view.scrollTop = 0;
        this.updateControls();
    }

    updateControls() {
        const select = this.overlay.querySelector('#ptv-student-select');
        const previous = this.overlay.querySelector('[data-action="previous"]');
        const next = this.overlay.querySelector('[data-action="next"]');
        select.value = String(this.currentIndex);
        previous.disabled = this.currentIndex <= this.obtéÍndexInicial();
        const overview = this.overlay.querySelector('[data-action="overview"]');
        if (overview) overview.hidden = this.currentIndex === VisualitzadorModal.INDEX_GRUP;
        next.disabled = this.currentIndex >= this.students.length - 1;
    }

    async handleStudentViewClick(event) {
        const studentButton = event.target.closest('[data-action="open-student"]');
        if (studentButton) {
            this.selectIndex(Number(studentButton.dataset.index));
            this.overlay.querySelector('#ptv-student-select').focus();
            return;
        }

        const button = event.target.closest('[data-action="download-pdf"]');
        if (!button || button.disabled) return;

        const target = this.overlay.querySelector('#powertoys-visualitzador-pdf-target');
        const student = this.students[this.currentIndex];
        if (!target || !student) return;

        button.disabled = true;
        button.textContent = '⏳ Generant...';

        try {
            await this.pdfExporter.exporta(target, student.nom);
        } catch (error) {
            this.logger.error('VisualitzadorModal → Error generant PDF:', error);
            alert(`Error generant el PDF: ${error.message}`);
        } finally {
            button.disabled = false;
            button.textContent = '⬇ Descarregar PDF';
        }
    }

    injectStyles() {
        if (document.getElementById('ptv-styles')) return;
        const style = document.createElement('style');
        style.id = 'ptv-styles';
        style.textContent = `
            body.ptv-modal-open { overflow: hidden; }
            .ptv-overlay { --ptv-bg:#0f0f13; --ptv-surface:#18181f; --ptv-surface2:#22222c; --ptv-border:#4b4b5f; --ptv-text:#f5f5ff; --ptv-muted:#c2c2d6; --ptv-green:#8dffc4; --ptv-green-dim:#0f2519; --ptv-red:#ffb3b3; --ptv-red-dim:#2a0f12; --ptv-yellow:#ffe08a; --ptv-yellow-dim:#2a2208; --ptv-accent:#b8aeff; position:fixed; inset:0; z-index:2147483647; background:var(--ptv-bg); color:var(--ptv-text); font-family:monospace; display:flex; flex-direction:column; width:100vw; height:100vh; height:100dvh; overflow:hidden; }
            .ptv-overlay * { box-sizing:border-box; }
            .ptv-top-bar { display:flex; align-items:center; justify-content:space-between; gap:16px; padding:16px 24px; border-bottom:1px solid var(--ptv-border); background:var(--ptv-surface); flex:0 0 auto; flex-wrap:wrap; }
            .ptv-brand { font-size:2.2rem; font-weight:700; color:var(--ptv-accent); } .ptv-brand span { color:var(--ptv-muted); font-weight:400; }
            .ptv-context-badge { color:var(--ptv-accent); border:1px solid var(--ptv-border); border-radius:999px; padding:7px 12px; font-size:1.28rem; font-weight:700; white-space:nowrap; background:var(--ptv-surface2); }
            .ptv-select-wrap { display:flex; align-items:center; gap:10px; flex:1; justify-content:center; min-width:280px; } .ptv-select-wrap label { color:var(--ptv-muted); text-transform:uppercase; font-size:1.44rem; letter-spacing:.08em; }
            #ptv-student-select.ptv-student-select { min-width:260px; max-width:460px; height:45px !important; min-height:45px; flex:1; background:var(--ptv-surface2); color:var(--ptv-text); border:1px solid var(--ptv-border); border-radius:8px; padding:9px 12px; font-size:1.4rem; line-height:1.2; }
            .ptv-close-btn, .ptv-nav-btn { background:transparent; color:var(--ptv-muted); border:1px solid var(--ptv-border); border-radius:8px; padding:9px 14px; cursor:pointer; font-size:1.4rem; } .ptv-close-btn:hover, .ptv-nav-btn:hover:not(:disabled) { color:var(--ptv-accent); border-color:var(--ptv-accent); } .ptv-nav-btn:disabled { opacity:.45; cursor:not-allowed; }
            .ptv-close-btn:focus-visible, .ptv-nav-btn:focus-visible, #ptv-student-select:focus-visible, .ptv-pdf-inline-btn:focus-visible { outline:3px solid var(--ptv-accent); outline-offset:3px; }
            .ptv-preview-disclaimer { flex:0 0 auto; margin:14px 24px 0; padding:12px 16px; border:1px solid var(--ptv-yellow); border-left:6px solid var(--ptv-yellow); border-radius:8px; background:var(--ptv-yellow-dim); color:var(--ptv-yellow); font-size:1.32rem; line-height:1.45; }
            .ptv-student-view { flex:1 1 auto; min-height:0; overflow:auto; padding:16px 24px 24px; } .ptv-empty-msg { padding:80px 40px; text-align:center; color:var(--ptv-muted); font-size:1.4rem; }
            .ptv-student-name { font-size:3.4rem; font-weight:900; line-height:1; margin-bottom:14px; } .ptv-last { color:var(--ptv-accent); }
            .ptv-main-grid { display:grid; grid-template-columns:minmax(0, 1fr) minmax(280px, 360px); gap:16px; align-items:start; min-width:0; }
            .ptv-table-scroll { min-width:0; overflow-x:auto; }
            .ptv-subjects-table { width:100%; border-collapse:separate; border-spacing:0; background:var(--ptv-surface); border:1px solid var(--ptv-border); border-radius:10px; overflow:hidden; }
            .ptv-subjects-table thead tr { background:var(--ptv-surface2); } .ptv-subjects-table th { font-size:1.2rem; text-transform:uppercase; letter-spacing:.08em; color:var(--ptv-muted); font-weight:700; padding:7px 10px; text-align:center; border-bottom:1px solid var(--ptv-border); white-space:nowrap; } .ptv-th-name { text-align:left !important; padding-left:14px !important; }
            .ptv-td-name { padding:8px 10px 8px 14px; white-space:normal; min-width:190px; max-width:260px; vertical-align:middle; } .ptv-subj-name-text { display:flex; flex-direction:column; gap:3px; font-weight:700; color:var(--ptv-text); line-height:1.18; overflow-wrap:anywhere; } .ptv-subj-code { font-size:1.18rem; color:var(--ptv-accent); letter-spacing:.03em; } .ptv-subj-label { font-size:1.4rem; }
            .ptv-td-ra { padding:5px 4px; text-align:center; vertical-align:middle; } .ptv-ra-pill { display:inline-flex; align-items:center; justify-content:center; width:56px; min-width:56px; height:48px; border-radius:6px; font-size:1.5rem; font-weight:900; } .ptv-ra-pill.pass { background:var(--ptv-green-dim); color:var(--ptv-green); border:1px solid var(--ptv-green); } .ptv-ra-pill.fail { background:var(--ptv-red-dim); color:var(--ptv-red); border:1px solid var(--ptv-red); } .ptv-ra-pill.pdt { background:var(--ptv-yellow-dim); color:var(--ptv-yellow); border:1px solid var(--ptv-yellow); } .ptv-ra-pill.empty { background:transparent; color:transparent; border:none; }
            .ptv-td-total { padding:5px 14px 5px 8px; text-align:center; vertical-align:middle; border-left:1px solid var(--ptv-border); } .ptv-total-pill { display:inline-flex; align-items:center; justify-content:center; width:64px; min-width:64px; height:56px; border-radius:8px; font-size:1.8rem; font-weight:900; } .ptv-total-pill.pass { background:var(--ptv-green-dim); color:var(--ptv-green); border:1px solid var(--ptv-green); } .ptv-total-pill.fail { background:var(--ptv-red-dim); color:var(--ptv-red); border:1px solid var(--ptv-red); } .ptv-total-pill.warn { background:var(--ptv-yellow-dim); color:var(--ptv-yellow); border:1px solid var(--ptv-yellow); } .ptv-total-pill.na { background:var(--ptv-surface2); color:var(--ptv-muted); border:1px dashed var(--ptv-border); font-size:1.3rem; }
            .ptv-td-provisional { padding:5px 8px; text-align:center; vertical-align:middle; white-space:nowrap; } .ptv-provisional-pill { display:inline-flex; align-items:center; justify-content:center; min-width:58px; min-height:46px; padding:0 10px; border:1px solid var(--ptv-accent); border-radius:7px; background:var(--ptv-surface2); color:var(--ptv-text); font-size:1.65rem; font-weight:900; } .ptv-provisional-pill.empty { border-color:var(--ptv-border); color:var(--ptv-muted); font-size:1.4rem; }
            .ptv-right-col { display:flex; flex-direction:column; gap:12px; min-width:0; position:sticky; top:16px; } .ptv-summary-card, .ptv-recover-card { background:var(--ptv-surface); border:1px solid var(--ptv-border); border-radius:10px; padding:16px 14px; display:flex; flex-direction:column; gap:9px; min-width:0; overflow-wrap:anywhere; } .ptv-section-title { font-size:1.2rem; text-transform:uppercase; letter-spacing:.1em; color:var(--ptv-muted); padding-bottom:4px; border-bottom:1px solid var(--ptv-border); margin:0; } .ptv-section-title--spaced { margin-top:14px; padding-top:12px; border-top:1px solid var(--ptv-border); } .ptv-stat-row { display:flex; align-items:center; justify-content:space-between; gap:14px; } .ptv-s-label { font-size:1.44rem; color:var(--ptv-muted); } .ptv-s-num { font-size:2.7rem; font-weight:900; line-height:1; } .ptv-s-num.ok { color:var(--ptv-green); } .ptv-s-num.ko { color:var(--ptv-red); } .ptv-s-num.pdt { color:var(--ptv-yellow); } .ptv-s-num.info { color:var(--ptv-accent); }
            .ptv-recover-card { border-color:var(--ptv-red); } .ptv-recover-card h3 { font-size:1.2rem; font-weight:700; color:var(--ptv-red); text-transform:uppercase; letter-spacing:.08em; margin:0 0 1px; } .ptv-recover-list { display:flex; flex-direction:column; gap:5px; min-width:0; } .ptv-recover-chip { border:1px solid var(--ptv-red); color:var(--ptv-red); padding:4px 10px; border-radius:5px; font-size:1.36rem; line-height:1.4; overflow-wrap:anywhere; }
            .ptv-pdf-inline-btn { font-family:monospace; font-size:1.56rem; background:var(--ptv-accent); border:none; color:var(--ptv-bg); padding:11px 24px; border-radius:8px; cursor:pointer; font-weight:700; display:block; margin:14px 0 0 auto; } .ptv-pdf-inline-btn:disabled { opacity:.5; cursor:wait; }
            .ptv-pdf-mode { background:#0f0f13; padding:28px 32px 32px; width:900px; } .ptv-pdf-mode .ptv-main-grid { grid-template-columns:1fr; gap:16px; } .ptv-pdf-mode .ptv-table-scroll { overflow:visible; } .ptv-pdf-mode .ptv-subjects-table { width:100%; min-width:0; table-layout:fixed; } .ptv-pdf-mode .ptv-subjects-table th { padding:5px 2px; font-size:1rem; white-space:normal; overflow-wrap:anywhere; } .ptv-pdf-mode .ptv-subjects-table th:first-child, .ptv-pdf-mode .ptv-subjects-table td:first-child { width:145px; } .ptv-pdf-mode .ptv-subjects-table th:nth-last-child(2), .ptv-pdf-mode .ptv-subjects-table td:nth-last-child(2) { width:76px; } .ptv-pdf-mode .ptv-subjects-table th:last-child, .ptv-pdf-mode .ptv-subjects-table td:last-child { width:70px; } .ptv-pdf-mode .ptv-td-name { white-space:normal; min-width:0; max-width:none; padding:6px; } .ptv-pdf-mode .ptv-td-ra { padding:3px 1px; } .ptv-pdf-mode .ptv-ra-pill { width:44px; min-width:44px; height:38px; font-size:1.2rem; } .ptv-pdf-mode .ptv-td-provisional { padding:3px 1px; } .ptv-pdf-mode .ptv-provisional-pill { min-width:46px; min-height:38px; padding:0 4px; font-size:1.3rem; } .ptv-pdf-mode .ptv-td-total { padding:3px; } .ptv-pdf-mode .ptv-total-pill { width:54px; min-width:54px; height:46px; font-size:1.5rem; } .ptv-pdf-mode .ptv-right-col { position:static; display:grid; grid-template-columns:1fr 1fr; gap:14px; } .ptv-pdf-mode .ptv-pdf-inline-btn { visibility:hidden; }
            .ptv-grup-title { font-size:2.8rem; font-weight:900; line-height:1; margin:0 0 12px; color:var(--ptv-accent); }
            .ptv-grup-notes { display:flex; flex-direction:column; gap:10px; margin-top:24px; } .ptv-grup-hint { margin:0; color:var(--ptv-muted); font-size:1.2rem; } .ptv-grup-toolbar { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px 24px; } .ptv-grup-filter { display:flex; align-items:center; gap:14px; font-size:1.3rem; } .ptv-grup-filter label { display:inline-flex; align-items:center; gap:8px; margin:0; color:var(--ptv-text); font-weight:700; cursor:pointer; } .ptv-grup-filter input { margin:0; width:16px; height:16px; accent-color:var(--ptv-accent); cursor:pointer; } .ptv-grup-filter-count { color:var(--ptv-muted); }
            .ptv-grup-legend { display:flex; align-items:center; flex-wrap:wrap; gap:6px 18px; color:var(--ptv-muted); font-size:1.1rem; } .ptv-grup-legend-item { display:inline-flex; align-items:center; gap:6px; } .ptv-grup-legend .ptv-grup-pill { min-width:30px; height:22px; padding:0 4px; font-size:1.1rem; border-width:1px; }
            .ptv-grup-scroll, .ptv-grup-panel-scroll { min-width:0; overflow-x:auto; } .ptv-grup-scroll { overflow-y:auto; max-block-size:calc(100dvh - 130px); background:var(--ptv-surface); border:1px solid var(--ptv-border); border-radius:10px; } .ptv-grup-table thead th { position:sticky; top:0; z-index:2; }
            .ptv-grup-table, .ptv-grup-stats-table { width:100%; border-collapse:separate; border-spacing:0; } .ptv-grup-table th, .ptv-grup-table td, .ptv-grup-stats-table th, .ptv-grup-stats-table td { padding:5px 6px; text-align:center; vertical-align:middle; border-bottom:1px solid var(--ptv-border); } .ptv-grup-table tbody tr:last-child > *, .ptv-grup-stats-table tbody tr:last-child > * { border-bottom:none; }
            .ptv-grup-table thead th, .ptv-grup-stats-table thead th { background:var(--ptv-surface2); color:var(--ptv-muted); font-size:1.2rem; font-weight:700; text-transform:uppercase; letter-spacing:.06em; vertical-align:top; white-space:nowrap; }
            .ptv-grup-mod-code { display:block; color:var(--ptv-accent); font-size:1.3rem; font-weight:700; letter-spacing:.03em; } .ptv-grup-mod-name { display:block; width:104px; margin:2px auto 0; font-size:1.05rem; font-weight:400; line-height:1.2; text-transform:none; letter-spacing:0; white-space:normal; overflow-wrap:anywhere; }
            .ptv-grup-table thead .ptv-grup-th-student { z-index:3; } .ptv-grup-table .ptv-grup-th-student, .ptv-grup-table .ptv-grup-td-student { position:sticky; left:0; z-index:1; text-align:left; padding-left:14px; min-width:230px; border-right:1px solid var(--ptv-border); } .ptv-grup-table .ptv-grup-td-student { background:var(--ptv-surface); } .ptv-grup-table tbody tr:hover > * { background:var(--ptv-surface2); }
            .ptv-grup-student-btn { background:none; border:none; padding:4px 0; color:var(--ptv-text); font-family:monospace; font-size:1.4rem; font-weight:700; text-align:left; cursor:pointer; } .ptv-grup-student-btn:hover { color:var(--ptv-accent); text-decoration:underline; } .ptv-grup-student-btn:focus-visible { outline:3px solid var(--ptv-accent); outline-offset:2px; }
            .ptv-grup-pill { display:inline-flex; align-items:center; justify-content:center; min-width:48px; height:36px; padding:0 6px; border:1px solid transparent; border-radius:6px; font-size:1.45rem; font-weight:900; } .ptv-grup-pill.pass { background:var(--ptv-green-dim); color:var(--ptv-green); border-color:var(--ptv-green); } .ptv-grup-pill.fail { background:var(--ptv-red-dim); color:var(--ptv-red); border-color:var(--ptv-red); } .ptv-grup-pill.warn { background:var(--ptv-yellow-dim); color:var(--ptv-yellow); border-color:var(--ptv-yellow); } .ptv-grup-pill.na { color:var(--ptv-muted); border:1px dotted var(--ptv-border); } .ptv-grup-pill.none { border:none; }
            .ptv-grup-pill { position:relative; overflow:hidden; } .ptv-grup-pill.fail::after { content:''; position:absolute; top:0; right:0; border-style:solid; border-width:0 9px 9px 0; border-color:transparent var(--ptv-red) transparent transparent; }
            .ptv-total-pill.prov { background:transparent; border-style:dashed; border-width:2px; font-style:italic; }
            .ptv-grup-pill.prov { background:transparent; border-style:dashed; border-width:2px; font-style:italic; font-weight:400; }
            .ptv-grup-td-count { white-space:nowrap; font-size:1.5rem; font-weight:900; color:var(--ptv-text); } .ptv-grup-td-count.ok { color:var(--ptv-green); } .ptv-grup-td-count.ko { color:var(--ptv-red); } .ptv-grup-td-count.pdt { color:var(--ptv-yellow); } .ptv-grup-td-count.zero { color:var(--ptv-muted); font-weight:400; }
            .ptv-grup-dashboard { display:flex; flex-direction:column; gap:14px; } .ptv-grup-cards { display:grid; grid-template-columns:repeat(auto-fit, minmax(170px, 1fr)); gap:12px; } .ptv-grup-card, .ptv-grup-panel { background:var(--ptv-surface); border:1px solid var(--ptv-border); border-radius:10px; padding:14px; min-width:0; } .ptv-grup-card-label { margin-top:6px; color:var(--ptv-muted); font-size:1.3rem; text-transform:uppercase; letter-spacing:.06em; } .ptv-grup-card-sub { margin-top:4px; color:var(--ptv-muted); font-size:1.15rem; }
            .ptv-grup-panels { display:flex; flex-direction:column; gap:14px; } .ptv-grup-trams { display:grid; grid-template-columns:repeat(auto-fit, minmax(190px, 1fr)); gap:12px; } .ptv-grup-tram { padding:12px 14px; background:var(--ptv-surface2); border:1px solid var(--ptv-border); border-radius:8px; min-width:0; } .ptv-grup-panel { display:flex; flex-direction:column; gap:9px; } .ptv-grup-panel-title { margin:0; padding-bottom:4px; border-bottom:1px solid var(--ptv-border); color:var(--ptv-muted); font-size:1.2rem; text-transform:uppercase; letter-spacing:.1em; }
            .ptv-grup-stats-table .ptv-grup-stats-name { text-align:left; font-size:1.3rem; font-weight:700; color:var(--ptv-text); min-width:200px; } .ptv-grup-td-rate { white-space:nowrap; font-size:1.4rem; font-weight:700; } .ptv-grup-bar { display:inline-block; width:110px; height:10px; margin-right:8px; border-radius:5px; background:var(--ptv-red-dim); border:1px solid var(--ptv-border); overflow:hidden; vertical-align:middle; } .ptv-grup-bar span { display:block; height:100%; background:var(--ptv-green); }
            .ptv-grup-sort-btn { background:none; border:none; padding:2px 0; color:inherit; font:inherit; text-transform:inherit; letter-spacing:inherit; cursor:pointer; } .ptv-grup-sort-btn:hover, [aria-sort] > .ptv-grup-sort-btn { color:var(--ptv-accent); } .ptv-grup-sort-arrow { color:var(--ptv-accent); } .ptv-grup-sort-arrow:empty::after { content:' ⇅'; color:var(--ptv-muted); opacity:.75; } .ptv-grup-sort-btn:hover .ptv-grup-sort-arrow:empty::after { color:var(--ptv-accent); opacity:1; } .ptv-grup-sort-btn:focus-visible { outline:3px solid var(--ptv-accent); outline-offset:2px; }
            .ptv-grup-td-dist { white-space:nowrap; } .ptv-grup-dist { display:inline-flex; align-items:flex-end; gap:2px; vertical-align:middle; } .ptv-grup-dist-col { display:flex; flex-direction:column; align-items:center; justify-content:flex-end; width:15px; } .ptv-grup-dist-bar { display:block; width:100%; border-radius:2px 2px 0 0; } .ptv-grup-dist-bar.pass { background:var(--ptv-green); } .ptv-grup-dist-bar.fail { background:repeating-linear-gradient(45deg, var(--ptv-red) 0 2px, transparent 2px 5px); border:1px solid var(--ptv-red); border-bottom:none; } .ptv-grup-dist-col.llindar { width:21px; margin-left:4px; padding-left:5px; border-left:1px dashed var(--ptv-muted); } .ptv-grup-dist-x { width:100%; border-top:1px solid var(--ptv-border); color:var(--ptv-muted); font-size:.95rem; line-height:1.3; text-align:center; } .ptv-grup-td-count:not(.zero) { white-space:nowrap; }
            .ptv-grup-count-btn { background:none; border:none; border-bottom:1px dotted currentColor; padding:0 3px; color:inherit; font:inherit; cursor:pointer; } .ptv-grup-count-btn:focus-visible { outline:3px solid var(--ptv-accent); outline-offset:2px; }
            .ptv-grup-popover { display:none; position:fixed; z-index:3; min-width:240px; padding:10px 14px; background:var(--ptv-surface2); border:1px solid var(--ptv-accent); border-radius:8px; box-shadow:0 8px 24px rgba(0,0,0,.6); color:var(--ptv-text); font-size:1.3rem; text-align:left; pointer-events:none; } .ptv-grup-popover.open { display:block; } .ptv-grup-popover-title { margin-bottom:6px; padding-bottom:4px; border-bottom:1px solid var(--ptv-border); color:var(--ptv-accent); font-weight:700; } .ptv-grup-popover-list { list-style:none; margin:0; padding:0; } .ptv-grup-popover-list.wide { columns:2; column-gap:24px; } .ptv-grup-popover-list li { display:flex; justify-content:space-between; gap:16px; padding:1px 0; break-inside:avoid; } .ptv-grup-popover-nota { color:var(--ptv-muted); font-weight:700; }
            .ptv-grup-textos { display:flex; flex-direction:column; gap:14px; margin-top:24px; } .ptv-grup-textos-panels { display:grid; grid-template-columns:repeat(auto-fit, minmax(420px, 1fr)); gap:14px; align-items:start; } .ptv-grup-copy { display:flex; flex-direction:column; align-items:flex-end; gap:8px; } .ptv-grup-copy.línia { flex-direction:row; align-items:center; } .ptv-grup-copy .ptv-grup-copy-field { width:100%; min-width:0; flex:1; height:auto; margin:0; padding:10px 12px; background:var(--ptv-surface2); color:var(--ptv-text); border:1px solid var(--ptv-border); border-radius:8px; font-family:monospace; font-size:1.3rem; line-height:1.45; box-shadow:none; } .ptv-grup-copy textarea.ptv-grup-copy-field { resize:vertical; } .ptv-grup-copy-field:focus-visible { outline:3px solid var(--ptv-accent); outline-offset:2px; } .ptv-grup-copy-btn { white-space:nowrap; font-family:monospace; }
            @media (max-width:1500px) { .ptv-main-grid { grid-template-columns:1fr; } .ptv-right-col { position:static; display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:12px; } .ptv-pdf-inline-btn { align-self:start; margin:0; } }
            @media (max-width:900px) { .ptv-right-col { grid-template-columns:1fr; } .ptv-td-name { min-width:160px; max-width:220px; } }
            @media (max-width:700px) { .ptv-student-view { padding:12px 14px 20px; } .ptv-top-bar { padding:14px 16px; } .ptv-brand { font-size:1.8rem; } .ptv-select-wrap { justify-content:flex-start; flex-wrap:wrap; min-width:0; width:100%; } #ptv-student-select.ptv-student-select { min-width:0; max-width:none; width:100%; } .ptv-ra-pill { width:44px; min-width:44px; height:40px; font-size:1.2rem; } .ptv-total-pill { width:52px; min-width:52px; height:48px; font-size:1.5rem; } }
        `;
        document.head.appendChild(style);
    }
}
