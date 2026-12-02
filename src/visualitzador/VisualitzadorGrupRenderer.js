import { VisualitzadorGrupModelBuilder } from './VisualitzadorGrupModelBuilder.js';

/**
 * Renderitza la vista de grup del visualitzador: taula alumnes × mòduls i dashboard resum.
 */
export class VisualitzadorGrupRenderer {
    constructor(grupModelBuilder = new VisualitzadorGrupModelBuilder()) {
        this.grupModelBuilder = grupModelBuilder;
    }

    /**
     * Crea el node complet de la vista de grup.
     * @param {Array<Object>} students Alumnes del model del visualitzador
     * @returns {HTMLElement}
     */
    renderGrup(students) {
        const model = this.grupModelBuilder.construeixModelGrup(students);
        const container = document.createElement('div');
        container.className = 'ptv-grup-view';

        const title = document.createElement('h1');
        title.className = 'ptv-grup-title';
        title.textContent = 'Resum del grup';
        container.appendChild(title);

        container.appendChild(this.creaLlegenda());

        const scroll = document.createElement('div');
        scroll.className = 'ptv-grup-scroll';
        scroll.appendChild(this.creaTaula(model));
        container.appendChild(scroll);

        container.appendChild(this.creaDashboard(model));

        return container;
    }

    /**
     * Explica la diferència visual entre notes definitives i provisionals.
     */
    creaLlegenda() {
        const legend = document.createElement('div');
        legend.className = 'ptv-grup-legend';

        [
            ['ptv-grup-pill pass', '7', 'Nota definitiva'],
            ['ptv-grup-pill pass prov', '7', 'Nota provisional'],
            ['ptv-grup-pill na', '·', 'Sense nota'],
        ].forEach(([className, mostra, text]) => {
            const item = document.createElement('span');
            item.className = 'ptv-grup-legend-item';
            const pill = document.createElement('span');
            pill.className = className;
            pill.setAttribute('aria-hidden', 'true');
            pill.textContent = mostra;
            item.append(pill, text);
            legend.appendChild(item);
        });

        const hint = document.createElement('span');
        hint.className = 'ptv-grup-legend-hint';
        hint.textContent = 'Clica un alumne per veure’n el detall.';
        legend.appendChild(hint);

        return legend;
    }

    /**
     * Crea la taula amb els alumnes a les files i els mòduls a les columnes.
     */
    creaTaula(model) {
        const table = document.createElement('table');
        table.className = 'ptv-grup-table';

        const thead = document.createElement('thead');
        const headRow = document.createElement('tr');
        const studentHeader = this.creaCapçalera('Alumne');
        studentHeader.classList.add('ptv-grup-th-student');
        headRow.appendChild(studentHeader);

        model.modules.forEach(module => {
            const th = document.createElement('th');
            th.scope = 'col';
            th.title = `${module.code} — ${module.name}`;
            const code = document.createElement('span');
            code.className = 'ptv-grup-mod-code';
            code.textContent = module.code;
            const name = document.createElement('span');
            name.className = 'ptv-grup-mod-name';
            name.textContent = module.name;
            th.append(code, name);
            headRow.appendChild(th);
        });

        headRow.append(this.creaCapçalera('Aprovats'), this.creaCapçalera('Suspesos'));
        thead.appendChild(headRow);
        table.appendChild(thead);

        const tbody = document.createElement('tbody');
        model.rows.forEach(row => tbody.appendChild(this.creaFilaAlumne(row, model.modules)));
        table.appendChild(tbody);

        return table;
    }

    creaCapçalera(text) {
        const th = document.createElement('th');
        th.scope = 'col';
        th.textContent = text;
        return th;
    }

    creaFilaAlumne(row, modules) {
        const tr = document.createElement('tr');

        const nameCell = document.createElement('th');
        nameCell.scope = 'row';
        nameCell.className = 'ptv-grup-td-student';
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'ptv-grup-student-btn';
        button.dataset.action = 'open-student';
        button.dataset.index = String(row.index);
        button.title = 'Obre el detall de l’alumne';
        button.textContent = row.nom;
        nameCell.appendChild(button);
        tr.appendChild(nameCell);

        row.cells.forEach((cell, columna) => {
            const td = document.createElement('td');
            td.appendChild(this.creaPillNota(cell, modules[columna]));
            tr.appendChild(td);
        });

        // Aprovats sobre mòduls avaluats (aprovats + suspesos); els pendents no hi compten.
        const avaluats = row.approved + row.failed;
        const aprovats = this.creaCel·laRecompte(`${row.approved} / ${avaluats}`, 'ok');
        aprovats.title = `${row.approved} mòduls aprovats de ${avaluats} avaluats`;

        tr.append(
            aprovats,
            this.creaCel·laRecompte(row.failed, row.failed > 0 ? 'ko' : 'zero'),
        );

        return tr;
    }

    /**
     * Crea la píndola d'una nota distingint definitiva, provisional i sense nota.
     */
    creaPillNota(cell, module) {
        const pill = document.createElement('span');
        const ésProvisional = cell.kind === VisualitzadorGrupModelBuilder.TIPUS_PROVISIONAL;
        pill.className = `ptv-grup-pill ${cell.cls}${ésProvisional ? ' prov' : ''}`;
        pill.dataset.kind = cell.kind;
        pill.textContent = cell.display;
        pill.title = this.obtéDescripcióNota(cell, module);
        return pill;
    }

    obtéDescripcióNota(cell, module) {
        const prefix = module ? `${module.code}: ` : '';
        if (cell.kind === VisualitzadorGrupModelBuilder.TIPUS_NO_MATRICULAT) return `${prefix}no matriculat`;
        if (cell.kind === VisualitzadorGrupModelBuilder.TIPUS_SENSE_NOTA) return `${prefix}sense nota`;
        if (cell.kind === VisualitzadorGrupModelBuilder.TIPUS_PROVISIONAL) return `${prefix}${cell.display} (provisional)`;
        return cell.provisional !== undefined
            ? `${prefix}${cell.display} (definitiva; provisional ${cell.provisional})`
            : `${prefix}${cell.display} (definitiva)`;
    }

    creaCel·laRecompte(value, cls) {
        const td = document.createElement('td');
        td.className = `ptv-grup-td-count ${cls}`;
        td.textContent = String(value);
        return td;
    }

    /**
     * Crea el dashboard resum del grup (només notes de mòdul, sense RA).
     */
    creaDashboard(model) {
        const { totals } = model;
        const dashboard = document.createElement('section');
        dashboard.className = 'ptv-grup-dashboard';
        dashboard.setAttribute('aria-labelledby', 'ptv-grup-dashboard-title');

        const title = document.createElement('h2');
        title.className = 'ptv-section-title';
        title.id = 'ptv-grup-dashboard-title';
        title.textContent = 'Resum de resultats';
        dashboard.appendChild(title);

        const cards = document.createElement('div');
        cards.className = 'ptv-grup-cards';
        cards.append(
            this.creaTargeta('Alumnes', totals.students, 'info'),
            this.creaTargeta('Mòduls', totals.modules, 'info'),
            this.creaTargeta('Notes posades', totals.graded, 'info',
                `${totals.definitive} definitives · ${totals.provisional} provisionals`),
            this.creaTargeta('Aprovades', this.formataPercentatge(totals.passRate), 'ok', `${totals.approved} notes`),
            this.creaTargeta('Suspeses', totals.failed, 'ko'),
            this.creaTargeta('Pendents', totals.pending, 'pdt'),
            this.creaTargeta('Nota mitjana', this.formataMitjana(totals.average), 'info'),
        );
        dashboard.appendChild(cards);

        const panels = document.createElement('div');
        panels.className = 'ptv-grup-panels';
        panels.append(this.creaPanellMòduls(model.moduleStats), this.creaPanellDistribució(totals));
        dashboard.appendChild(panels);

        return dashboard;
    }

    creaTargeta(label, value, cls, detall = '') {
        const card = document.createElement('div');
        card.className = 'ptv-grup-card';
        const num = document.createElement('div');
        num.className = `ptv-s-num ${cls}`;
        num.textContent = String(value);
        const text = document.createElement('div');
        text.className = 'ptv-grup-card-label';
        text.textContent = label;
        card.append(num, text);
        if (detall) {
            const sub = document.createElement('div');
            sub.className = 'ptv-grup-card-sub';
            sub.textContent = detall;
            card.appendChild(sub);
        }
        return card;
    }

    /**
     * Taula de resultats per mòdul amb barra de percentatge d'aprovats.
     */
    creaPanellMòduls(moduleStats) {
        const panel = document.createElement('div');
        panel.className = 'ptv-grup-panel';
        const title = document.createElement('h3');
        title.className = 'ptv-grup-panel-title';
        title.textContent = 'Resultats per mòdul';
        panel.appendChild(title);

        const scroll = document.createElement('div');
        scroll.className = 'ptv-grup-panel-scroll';
        const table = document.createElement('table');
        table.className = 'ptv-grup-stats-table';
        const thead = document.createElement('thead');
        const headRow = document.createElement('tr');
        ['Mòdul', 'Notes', 'Provisionals', 'Aprovats', 'Suspesos', 'Pendents', '% aprovats', 'Mitjana']
            .forEach(text => headRow.appendChild(this.creaCapçalera(text)));
        thead.appendChild(headRow);
        table.appendChild(thead);

        const tbody = document.createElement('tbody');
        moduleStats.forEach(stats => {
            const tr = document.createElement('tr');
            const name = document.createElement('th');
            name.scope = 'row';
            name.className = 'ptv-grup-stats-name';
            const code = document.createElement('span');
            code.className = 'ptv-grup-mod-code';
            code.textContent = stats.code;
            name.append(code, stats.name);
            tr.appendChild(name);

            tr.append(
                this.creaCel·laRecompte(stats.graded, 'zero'),
                this.creaCel·laRecompte(stats.provisional, 'zero'),
                this.creaCel·laRecompte(stats.approved, 'ok'),
                this.creaCel·laRecompte(stats.failed, stats.failed > 0 ? 'ko' : 'zero'),
                this.creaCel·laRecompte(stats.pending, stats.pending > 0 ? 'pdt' : 'zero'),
                this.creaCel·laPercentatge(stats.passRate),
                this.creaCel·laRecompte(this.formataMitjana(stats.average), 'zero'),
            );
            tbody.appendChild(tr);
        });
        table.appendChild(tbody);
        scroll.appendChild(table);
        panel.appendChild(scroll);

        return panel;
    }

    creaCel·laPercentatge(passRate) {
        const td = document.createElement('td');
        td.className = 'ptv-grup-td-rate';
        if (passRate === null) {
            td.textContent = '–';
            return td;
        }

        const bar = document.createElement('span');
        bar.className = 'ptv-grup-bar';
        bar.setAttribute('aria-hidden', 'true');
        const fill = document.createElement('span');
        fill.style.width = `${passRate}%`;
        bar.appendChild(fill);
        td.append(bar, this.formataPercentatge(passRate));
        return td;
    }

    /**
     * Distribució d'alumnes segons el nombre de mòduls suspesos.
     */
    creaPanellDistribució(totals) {
        const panel = document.createElement('div');
        panel.className = 'ptv-grup-panel';
        const title = document.createElement('h3');
        title.className = 'ptv-grup-panel-title';
        title.textContent = 'Alumnes segons mòduls suspesos';
        panel.appendChild(title);

        totals.distribution.forEach((tram, index) => {
            const row = document.createElement('div');
            row.className = 'ptv-stat-row';
            const label = document.createElement('span');
            label.className = 'ptv-s-label';
            label.textContent = tram.label;
            const value = document.createElement('span');
            value.className = `ptv-s-num ${index === 0 ? 'ok' : 'ko'}`;
            value.textContent = String(tram.count);
            row.append(label, value);
            panel.appendChild(row);
        });

        return panel;
    }

    formataPercentatge(value) {
        return value === null ? '–' : `${value}%`;
    }

    formataMitjana(value) {
        return value === null ? '–' : value.toFixed(1).replace('.', ',');
    }
}
