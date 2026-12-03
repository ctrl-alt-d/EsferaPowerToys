import { VisualitzadorGrupModelBuilder } from './VisualitzadorGrupModelBuilder.js';

/**
 * Renderitza la vista de grup del visualitzador: taula alumnes × mòduls i dashboard resum.
 */
export class VisualitzadorGrupRenderer {
    static TÍTOL_FELICITACIÓ = 'L’equip docent et felicita pels bons resultats acadèmics durant aquest trimestre.';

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
        title.textContent = 'Panell sessió d’avaluació';
        container.appendChild(title);

        // Primer les estadístiques generals i després el detall de notes per alumne.
        const popover = this.creaPopover();
        container.appendChild(this.creaDashboard(model, popover));
        container.appendChild(this.creaSeccióNotes(model));
        container.appendChild(this.creaSeccióTextos(model));
        container.appendChild(popover);

        return container;
    }

    /**
     * Secció amb els textos per copiar: el resum general del grup i els alumnes destacats.
     */
    creaSeccióTextos(model) {
        const section = document.createElement('section');
        section.className = 'ptv-grup-textos';
        section.setAttribute('aria-labelledby', 'ptv-grup-textos-title');

        const title = document.createElement('h2');
        title.className = 'ptv-section-title';
        title.id = 'ptv-grup-textos-title';
        title.textContent = 'Textos per copiar';

        const panels = document.createElement('div');
        panels.className = 'ptv-grup-textos-panels';

        const resum = document.createElement('div');
        resum.className = 'ptv-grup-panel';
        resum.append(
            this.creaTítolPanell('Resum general del grup'),
            this.creaCaixaCopiable('resum', 'Resum general del grup', this.generaTextResum(model)),
        );

        const nota = VisualitzadorGrupModelBuilder.NOTA_DESTACAT;
        const destacats = document.createElement('div');
        destacats.className = 'ptv-grup-panel';
        destacats.append(
            this.creaTítolPanell(`Alumnes amb ${nota} o més a tots els mòduls (${model.destacats.length})`),
            this.creaCaixaCopiable('felicitació', 'Títol de la felicitació', VisualitzadorGrupRenderer.TÍTOL_FELICITACIÓ, false),
            this.creaCaixaCopiable('destacats', `Alumnes amb ${nota} o més a tots els mòduls`, this.generaTextDestacats(model.destacats)),
        );

        panels.append(resum, destacats);
        section.append(title, panels);
        return section;
    }

    creaTítolPanell(text) {
        const title = document.createElement('h3');
        title.className = 'ptv-grup-panel-title';
        title.textContent = text;
        return title;
    }

    /**
     * Crea una caixa de text de només lectura amb un botó per copiar-ne el contingut.
     * @param {string} clau Identificador de la caixa (data-copy)
     * @param {string} etiqueta Nom accessible de la caixa
     * @param {string} text Contingut
     * @param {boolean} multilínia Si és false, es fa servir un input d'una sola línia
     */
    creaCaixaCopiable(clau, etiqueta, text, multilínia = true) {
        const wrap = document.createElement('div');
        wrap.className = `ptv-grup-copy${multilínia ? '' : ' línia'}`;

        const field = document.createElement(multilínia ? 'textarea' : 'input');
        if (multilínia) field.rows = Math.min(14, Math.max(3, text.split('\n').length));
        else field.type = 'text';
        field.className = 'ptv-grup-copy-field';
        field.readOnly = true;
        field.dataset.copy = clau;
        field.setAttribute('aria-label', etiqueta);
        field.value = text;
        // Les fletxes mouen el cursor dins la caixa i no han de canviar d'alumne.
        field.addEventListener('keydown', event => {
            if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') event.stopPropagation();
        });

        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'ptv-nav-btn ptv-grup-copy-btn';
        button.dataset.action = 'copy';
        button.dataset.target = clau;
        button.setAttribute('aria-label', `Copia: ${etiqueta}`);
        button.textContent = '📋 Copia';
        button.addEventListener('click', async () => {
            const copiat = await this.copiaText(field);
            button.textContent = copiat ? '✓ Copiat' : '✗ No s’ha pogut copiar';
            setTimeout(() => { button.textContent = '📋 Copia'; }, 2000);
        });

        wrap.append(field, button);
        return wrap;
    }

    /**
     * Copia el contingut d'una caixa al porta-retalls.
     * @returns {Promise<boolean>} Si s'ha pogut copiar
     */
    async copiaText(field) {
        field.select();
        try {
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(field.value);
                return true;
            }
        } catch {
            // Sense permís per al porta-retalls: es prova amb la selecció feta.
        }
        try {
            return document.execCommand('copy');
        } catch {
            return false;
        }
    }

    /**
     * Text pla amb el resum general del grup: indicadors globals, distribució d'alumnes i resultats per mòdul.
     */
    generaTextResum(model) {
        const { totals } = model;
        const línies = [
            'Resum general del grup',
            `Alumnes: ${totals.students}`,
            `Mòduls: ${totals.modules}`,
            `Notes posades: ${totals.graded} (${totals.definitive} definitives, ${totals.provisional} provisionals)`,
            `Aprovades: ${totals.approved} (${this.formataPercentatge(totals.passRate)})`,
            `Suspeses: ${totals.failed}`,
            `Pendents: ${totals.pending}`,
            `Nota mitjana: ${this.formataMitjana(totals.average)}`,
            '',
            'Alumnes segons mòduls suspesos',
            ...totals.distribution.map(tram => `- ${tram.label}: ${tram.count}`),
            '',
            'Resultats per mòdul',
            ...model.moduleStats.map(stats => `- ${stats.code} ${stats.name}: `
                + `${stats.approved} aprovats, ${stats.failed} suspesos, ${stats.pending} pendents; `
                + `${this.formataPercentatge(stats.passRate)} aprovats; mitjana ${this.formataMitjana(stats.average)}`),
        ];

        return línies.join('\n');
    }

    /**
     * Llista dels alumnes destacats (ja ordenats per mitjana), un per línia amb el nombre de mòduls i la mitjana.
     */
    generaTextDestacats(destacats) {
        if (destacats.length === 0) return 'Cap alumne compleix el criteri.';
        return destacats
            .map(alumne => `${alumne.nom} — ${alumne.modules} ${alumne.modules === 1 ? 'mòdul' : 'mòduls'}, `
                + `mitjana ${alumne.average.toFixed(2).replace('.', ',')}`)
            .join('\n');
    }

    /**
     * Secció amb la taula de notes alumnes × mòduls i la llegenda a sota.
     */
    creaSeccióNotes(model) {
        const section = document.createElement('section');
        section.className = 'ptv-grup-notes';
        section.setAttribute('aria-labelledby', 'ptv-grup-notes-title');

        const title = document.createElement('h2');
        title.className = 'ptv-section-title';
        title.id = 'ptv-grup-notes-title';
        title.textContent = 'Notes';
        const hint = document.createElement('p');
        hint.className = 'ptv-grup-hint';
        hint.textContent = 'Clica un alumne per veure’n el detall, o una capçalera per ordenar.';

        const table = this.creaTaula(model);
        const toolbar = document.createElement('div');
        toolbar.className = 'ptv-grup-toolbar';
        toolbar.append(hint, this.creaFiltreAlumnes(table));

        const scroll = document.createElement('div');
        scroll.className = 'ptv-grup-scroll';
        scroll.appendChild(table);

        section.append(title, toolbar, scroll, this.creaLlegenda());
        return section;
    }

    /**
     * Crea el filtre que deixa visibles només els alumnes amb algun mòdul suspès o pendent.
     */
    creaFiltreAlumnes(table) {
        const filtre = document.createElement('div');
        filtre.className = 'ptv-grup-filter';
        const label = document.createElement('label');
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.dataset.filter = 'atenció';
        label.append(checkbox, ' Només alumnes amb mòduls suspesos o pendents');
        const recompte = document.createElement('span');
        recompte.className = 'ptv-grup-filter-count';
        recompte.setAttribute('aria-live', 'polite');

        const aplica = () => {
            const files = Array.from(table.querySelectorAll('tbody tr'));
            files.forEach(tr => {
                tr.hidden = checkbox.checked && tr.dataset.atenció !== 'true';
            });
            const visibles = files.filter(tr => !tr.hidden).length;
            recompte.textContent = `${visibles} de ${files.length} alumnes`;
        };
        checkbox.addEventListener('change', aplica);
        aplica();

        filtre.append(label, recompte);
        return filtre;
    }

    /**
     * Crea el popup compartit que llista els alumnes d'un indicador de la taula de mòduls.
     */
    creaPopover() {
        const popover = document.createElement('div');
        popover.className = 'ptv-grup-popover';
        popover.setAttribute('role', 'tooltip');
        popover.id = 'ptv-grup-popover';
        return popover;
    }

    /**
     * Omple el popup amb els alumnes indicats i el col·loca sota (o sobre) l'element que l'obre.
     */
    mostraPopover(popover, anchor, títol, alumnes) {
        popover.textContent = '';
        const heading = document.createElement('div');
        heading.className = 'ptv-grup-popover-title';
        heading.textContent = títol;
        const list = document.createElement('ul');
        list.className = `ptv-grup-popover-list${alumnes.length > 15 ? ' wide' : ''}`;
        alumnes.forEach(alumne => {
            const item = document.createElement('li');
            const nom = document.createElement('span');
            nom.textContent = alumne.nom;
            const nota = document.createElement('span');
            nota.className = 'ptv-grup-popover-nota';
            nota.textContent = alumne.nota;
            item.append(nom, nota);
            list.appendChild(item);
        });
        popover.append(heading, list);
        popover.classList.add('open');

        const MARGE = 8;
        const rect = anchor.getBoundingClientRect();
        const left = Math.min(rect.left, window.innerWidth - popover.offsetWidth - MARGE);
        const sota = rect.bottom + 4;
        const top = sota + popover.offsetHeight > window.innerHeight - MARGE
            ? rect.top - popover.offsetHeight - 4
            : sota;
        popover.style.left = `${Math.max(MARGE, left)}px`;
        popover.style.top = `${Math.max(MARGE, top)}px`;
    }

    amagaPopover(popover) {
        popover.classList.remove('open');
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
            ['ptv-grup-pill fail', '3', 'Suspès (cantonada marcada)'],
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
        // «Aprovats» ordena de millor a pitjor: menys mòduls suspesos primer i, en cas d'empat, més aprovats.
        const ordenables = [
            { text: 'Alumne', key: 'nom', valor: row => row.index },
            { text: 'Aprovats', key: 'approved', valor: row => row.failed * 1000 - row.approved, descripció: 'menys mòduls suspesos' },
            { text: 'Suspesos', key: 'failed', ascendentInicial: false, descripció: 'mòduls suspesos' },
        ].map(columna => this.creaCapçaleraOrdenable(columna));
        ordenables[0].th.classList.add('ptv-grup-th-student');
        headRow.appendChild(ordenables[0].th);

        // Cada mòdul es pot ordenar per nota; les cel·les sense nota numèrica queden al final.
        model.modules.forEach((module, columna) => {
            const code = document.createElement('span');
            code.className = 'ptv-grup-mod-code';
            code.textContent = module.code;
            const name = document.createElement('span');
            name.className = 'ptv-grup-mod-name';
            name.textContent = module.name;
            const ordenable = this.creaCapçaleraOrdenable({
                contingut: [code, name],
                key: `mòdul:${module.code}`,
                valor: row => this.grupModelBuilder.obtéNotaNumèrica(row.cells[columna]),
                ascendentInicial: false,
                descripció: `nota de ${module.code} — ${module.name}`,
            });
            headRow.appendChild(ordenable.th);
            ordenables.push(ordenable);
        });

        headRow.append(ordenables[1].th, ordenables[2].th);
        thead.appendChild(headRow);
        table.appendChild(thead);

        const tbody = document.createElement('tbody');
        const files = model.rows.map(row => ({ stats: row, tr: this.creaFilaAlumne(row, model.modules) }));
        table.appendChild(tbody);
        this.activaOrdenació(tbody, files, ordenables, (a, b) => a.index - b.index);

        return table;
    }

    /**
     * Crea una capçalera amb un botó d'ordenació.
     * @param {{text?: string, contingut?: Array<Node>, key: string, valor?: function, ascendentInicial?: boolean, descripció?: string}} columna
     * @returns {Object} La columna amb les referències al th i al botó
     */
    creaCapçaleraOrdenable(columna) {
        const th = document.createElement('th');
        th.scope = 'col';
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'ptv-grup-sort-btn';
        button.dataset.sort = columna.key;
        button.title = `Ordena per ${columna.descripció ?? columna.text.toLowerCase()}`;
        button.append(...(columna.contingut ?? [columna.text]));
        const arrow = document.createElement('span');
        arrow.className = 'ptv-grup-sort-arrow';
        arrow.setAttribute('aria-hidden', 'true');
        button.appendChild(arrow);
        th.appendChild(button);
        return { ...columna, th, button, arrow };
    }

    /**
     * Connecta els botons d'ordenació d'una taula i aplica l'ordre inicial (primera columna, ascendent).
     * Clicar la columna activa n'inverteix el sentit.
     * @param {HTMLElement} tbody
     * @param {Array<{stats: Object, tr: HTMLElement}>} files
     * @param {Array<Object>} ordenables Columnes creades amb creaCapçaleraOrdenable
     * @param {function} desempat Comparador de dues files amb el mateix valor
     */
    activaOrdenació(tbody, files, ordenables, desempat) {
        const estat = { key: ordenables[0].key, ascendent: true };

        ordenables.forEach(columna => {
            columna.button.addEventListener('click', () => {
                estat.ascendent = estat.key === columna.key ? !estat.ascendent : columna.ascendentInicial !== false;
                estat.key = columna.key;
                this.aplicaOrdenació(tbody, files, estat, ordenables, desempat);
            });
        });

        this.aplicaOrdenació(tbody, files, estat, ordenables, desempat);
    }

    creaCapçalera(text) {
        const th = document.createElement('th');
        th.scope = 'col';
        th.textContent = text;
        return th;
    }

    creaFilaAlumne(row, modules) {
        const tr = document.createElement('tr');
        tr.dataset.atenció = String(row.failed + row.pending > 0);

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
    creaDashboard(model, popover) {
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
        panels.append(this.creaPanellMòduls(model.moduleStats, popover), this.creaPanellDistribució(totals));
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
     * Taula de resultats per mòdul amb barra de percentatge d'aprovats i distribució de notes.
     * Es pot ordenar per mòdul, percentatge d'aprovats, mitjana i mediana.
     */
    creaPanellMòduls(moduleStats, popover) {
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
        const tbody = document.createElement('tbody');
        const maxAlumnes = Math.max(0, ...moduleStats.flatMap(stats => stats.distribution));
        const files = moduleStats.map(stats => ({ stats, tr: this.creaFilaMòdul(stats, maxAlumnes, popover) }));
        const ordenables = [];

        [
            { text: 'Mòdul', key: 'code' },
            { text: 'Notes' },
            { text: 'Provisionals' },
            { text: 'Aprovats' },
            { text: 'Suspesos' },
            { text: 'Pendents' },
            { text: '% aprovats', key: 'passRate', ascendentInicial: false },
            { text: 'Mitjana', key: 'average', ascendentInicial: false },
            { text: 'Mediana', key: 'median', ascendentInicial: false },
            { text: 'Distribució de notes' },
        ].forEach(columna => {
            if (!columna.key) {
                headRow.appendChild(this.creaCapçalera(columna.text));
                return;
            }

            const ordenable = this.creaCapçaleraOrdenable(columna);
            headRow.appendChild(ordenable.th);
            ordenables.push(ordenable);
        });

        thead.appendChild(headRow);
        table.append(thead, tbody);
        this.activaOrdenació(tbody, files, ordenables, (a, b) => String(a.code).localeCompare(String(b.code)));
        scroll.appendChild(table);
        panel.appendChild(scroll);

        return panel;
    }

    creaFilaMòdul(stats, maxAlumnes, popover) {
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
            this.creaCel·laAlumnes(stats, 'approved', 'Aprovats', 'ok', popover),
            this.creaCel·laAlumnes(stats, 'failed', 'Suspesos', 'ko', popover),
            this.creaCel·laAlumnes(stats, 'pending', 'Pendents', 'pdt', popover),
            this.creaCel·laPercentatge(stats.passRate),
            this.creaCel·laRecompte(this.formataMitjana(stats.average), 'zero'),
            this.creaCel·laRecompte(this.formataMitjana(stats.median), 'zero'),
            this.creaCel·laDistribució(stats, maxAlumnes),
        );

        return tr;
    }

    /**
     * Cel·la de recompte que, si té alumnes, obre un popup amb la seva llista
     * en passar-hi el ratolí, enfocar-la o clicar-la.
     */
    creaCel·laAlumnes(stats, clau, etiqueta, cls, popover) {
        const alumnes = stats.alumnes[clau];
        if (alumnes.length === 0) return this.creaCel·laRecompte(0, 'zero');

        const td = this.creaCel·laRecompte('', cls);
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'ptv-grup-count-btn';
        button.dataset.popover = clau;
        button.setAttribute('aria-describedby', popover.id);
        button.textContent = String(alumnes.length);
        const mostra = () => this.mostraPopover(popover, button, `${stats.code} · ${etiqueta} (${alumnes.length})`, alumnes);
        const amaga = () => this.amagaPopover(popover);
        button.addEventListener('mouseenter', mostra);
        button.addEventListener('focus', mostra);
        button.addEventListener('click', mostra);
        button.addEventListener('mouseleave', amaga);
        button.addEventListener('blur', amaga);
        td.appendChild(button);

        return td;
    }

    /**
     * Reordena les files d'una taula i actualitza l'indicador de les capçaleres.
     * Les files sense valor queden sempre al final.
     */
    aplicaOrdenació(tbody, files, estat, ordenables, desempat) {
        const sentit = estat.ascendent ? 1 : -1;
        const columna = ordenables.find(ordenable => ordenable.key === estat.key);
        const valor = columna.valor ?? (stats => stats[columna.key]);
        const ordenades = [...files].sort((a, b) => {
            const valorA = valor(a.stats);
            const valorB = valor(b.stats);
            if (valorA === null || valorB === null) {
                if (valorA === valorB) return desempat(a.stats, b.stats);
                return valorA === null ? 1 : -1;
            }
            const diferència = typeof valorA === 'number'
                ? valorA - valorB
                : String(valorA).localeCompare(String(valorB));
            return diferència * sentit || desempat(a.stats, b.stats);
        });

        ordenades.forEach(fila => tbody.appendChild(fila.tr));
        ordenables.forEach(({ key, th, arrow }) => {
            const activa = key === estat.key;
            arrow.textContent = activa ? ` ${estat.ascendent ? '▲' : '▼'}` : '';
            if (activa) th.setAttribute('aria-sort', estat.ascendent ? 'ascending' : 'descending');
            else th.removeAttribute('aria-sort');
        });
    }

    /**
     * Gràfic de barres de la distribució de notes d'un mòdul (x: nota, y: alumnes).
     * @param {Object} stats Indicadors del mòdul
     * @param {number} maxAlumnes Màxim d'alumnes amb una mateixa nota entre tots els mòduls (escala comuna)
     */
    creaCel·laDistribució(stats, maxAlumnes) {
        const ALÇADA_MÀXIMA = 40;
        const td = document.createElement('td');
        td.className = 'ptv-grup-td-dist';

        const chart = document.createElement('span');
        chart.className = 'ptv-grup-dist';
        chart.setAttribute('role', 'img');
        const resum = stats.distribution
            .map((alumnes, nota) => (alumnes > 0 ? `${nota}: ${alumnes}` : ''))
            .filter(Boolean)
            .join(', ');
        chart.setAttribute('aria-label', resum
            ? `Alumnes per nota — ${resum}`
            : 'Sense notes numèriques');

        stats.distribution.forEach((alumnes, nota) => {
            const col = document.createElement('span');
            col.className = `ptv-grup-dist-col${nota === 5 ? ' llindar' : ''}`;
            col.title = `Nota ${nota}: ${alumnes} ${alumnes === 1 ? 'alumne' : 'alumnes'}`;
            const bar = document.createElement('span');
            bar.className = `ptv-grup-dist-bar ${nota >= 5 ? 'pass' : 'fail'}`;
            bar.dataset.count = String(alumnes);
            bar.style.height = alumnes > 0
                ? `${Math.max(3, Math.round((alumnes / maxAlumnes) * ALÇADA_MÀXIMA))}px`
                : '0px';
            const label = document.createElement('span');
            label.className = 'ptv-grup-dist-x';
            label.textContent = String(nota);
            col.append(bar, label);
            chart.appendChild(col);
        });

        td.appendChild(chart);

        return td;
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
        const trams = document.createElement('div');
        trams.className = 'ptv-grup-trams';
        panel.appendChild(trams);

        totals.distribution.forEach((tram, index) => {
            const box = document.createElement('div');
            box.className = 'ptv-grup-tram';
            const value = document.createElement('div');
            value.className = `ptv-s-num ${index === 0 ? 'ok' : 'ko'}`;
            value.textContent = String(tram.count);
            const label = document.createElement('div');
            label.className = 'ptv-grup-card-label';
            label.textContent = tram.label;
            box.append(value, label);
            trams.appendChild(box);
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
