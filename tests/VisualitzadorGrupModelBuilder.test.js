import { describe, test, expect, beforeEach } from '@jest/globals';
import { VisualitzadorGrupModelBuilder } from '../src/visualitzador/VisualitzadorGrupModelBuilder.js';

describe('VisualitzadorGrupModelBuilder', () => {
    let builder;

    const students = [
        {
            id: '1',
            nom: 'Alumna, A',
            subjects: [
                { code: 'M02', name: 'Mòdul 2 ¬(M02)', final: 4, ras: [{ key: '01RA', raw: 3 }] },
                { code: 'M01', name: 'Mòdul 1 ¬(M01)', final: 8, provisional: 7, ras: [] },
                { code: 'M03', name: 'Mòdul 3', final: '', ras: [{ key: '01RA', raw: 6 }] },
            ],
        },
        {
            id: '2',
            nom: 'Alumne, B',
            subjects: [
                { code: 'M01', name: 'Mòdul 1 ¬(M01)', final: '', provisional: 6, ras: [] },
                { code: 'M02', name: 'Mòdul 2 ¬(M02)', final: 'PDT', ras: [] },
            ],
        },
    ];

    beforeEach(() => {
        builder = new VisualitzadorGrupModelBuilder();
    });

    test('hauria de posar els mòduls com a columnes ordenades per codi i sense el sufix del codi', () => {
        const model = builder.construeixModelGrup(students);

        expect(model.modules).toEqual([
            { code: 'M01', name: 'Mòdul 1' },
            { code: 'M02', name: 'Mòdul 2' },
            { code: 'M03', name: 'Mòdul 3' },
        ]);
        expect(model.rows.map(row => row.nom)).toEqual(['Alumna, A', 'Alumne, B']);
        expect(model.rows.map(row => row.index)).toEqual([0, 1]);
    });

    test('hauria de distingir notes definitives, provisionals, sense nota i no matriculat', () => {
        const model = builder.construeixModelGrup(students);

        expect(model.rows[0].cells).toEqual([
            { kind: 'final', value: 8, display: '8', cls: 'pass', provisional: '7' },
            { kind: 'final', value: 4, display: '4', cls: 'fail' },
            { kind: 'empty', value: null, display: '·', cls: 'na' },
        ]);
        expect(model.rows[1].cells).toEqual([
            { kind: 'provisional', value: 6, display: '6', cls: 'pass' },
            { kind: 'final', value: 'PDT', display: 'PDT', cls: 'warn' },
            { kind: 'none', value: null, display: '', cls: 'none' },
        ]);
    });

    test('hauria de tractar una provisional 0 com a nota suspesa i no com a buida', () => {
        const model = builder.construeixModelGrup([
            { id: '1', nom: 'A', subjects: [{ code: 'M01', name: 'M', final: '', provisional: 0, ras: [] }] },
        ]);

        expect(model.rows[0].cells[0]).toEqual({ kind: 'provisional', value: 0, display: '0', cls: 'fail' });
    });

    test('hauria de mostrar la nota provisional quan la nota final és PQ', () => {
        const model = builder.construeixModelGrup([
            {
                id: '1',
                nom: 'A',
                subjects: [
                    { code: 'M01', name: 'M1', final: 'PQ', provisional: 7, ras: [] },
                    { code: 'M02', name: 'M2', final: 'PQ', provisional: 3, ras: [] },
                    { code: 'M03', name: 'M3', final: 'PQ', ras: [] },
                ],
            },
        ]);

        expect(model.rows[0].cells).toEqual([
            { kind: 'provisional', value: 7, display: '7', cls: 'pass' },
            { kind: 'provisional', value: 3, display: '3', cls: 'fail' },
            { kind: 'final', value: 'PQ', display: 'PQ', cls: 'warn' },
        ]);
        expect(model.rows[0]).toMatchObject({ approved: 1, failed: 1, pending: 1 });
        expect(model.totals).toMatchObject({ definitive: 1, provisional: 2, average: 5 });
    });

    test('hauria de calcular els recomptes per alumne i per mòdul sense comptar RAs', () => {
        const model = builder.construeixModelGrup(students);

        expect(model.rows[0]).toMatchObject({ approved: 1, failed: 1, pending: 0 });
        expect(model.rows[1]).toMatchObject({ approved: 1, failed: 0, pending: 1 });
        expect(model.moduleStats).toMatchObject([
            { code: 'M01', name: 'Mòdul 1', graded: 2, approved: 2, failed: 0, pending: 0, provisional: 1, passRate: 100, average: 7, distribution: [0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0] },
            { code: 'M02', name: 'Mòdul 2', graded: 2, approved: 0, failed: 1, pending: 1, provisional: 0, passRate: 0, average: 4, distribution: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0] },
            { code: 'M03', name: 'Mòdul 3', graded: 0, approved: 0, failed: 0, pending: 0, provisional: 0, passRate: null, average: null, distribution: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
        ]);
    });

    test('hauria d’arrodonir i acotar les notes de la distribució i ignorar els codis', () => {
        const model = builder.construeixModelGrup([
            { id: '1', nom: 'A', subjects: [{ code: 'M01', name: 'M', final: '', provisional: 6.5, ras: [] }] },
            { id: '2', nom: 'B', subjects: [{ code: 'M01', name: 'M', final: 7, ras: [] }] },
            { id: '3', nom: 'C', subjects: [{ code: 'M01', name: 'M', final: 'NA', ras: [] }] },
            { id: '4', nom: 'D', subjects: [{ code: 'M01', name: 'M', final: 'PDT', ras: [] }] },
            { id: '5', nom: 'E', subjects: [{ code: 'M01', name: 'M', final: 10, ras: [] }] },
        ]);

        expect(model.moduleStats[0].distribution).toEqual([0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 1]);
    });

    test('hauria de calcular la mediana i llistar els alumnes de cada resultat per mòdul', () => {
        const model = builder.construeixModelGrup([
            { id: '1', nom: 'A', subjects: [{ code: 'M01', name: 'M', final: 9, ras: [] }, { code: 'M02', name: 'N', final: 2, ras: [] }] },
            { id: '2', nom: 'B', subjects: [{ code: 'M01', name: 'M', final: 'PQ', provisional: 4, ras: [] }, { code: 'M02', name: 'N', final: 6, ras: [] }] },
            { id: '3', nom: 'C', subjects: [{ code: 'M01', name: 'M', final: 5, ras: [] }, { code: 'M02', name: 'N', final: 'PDT', ras: [] }] },
            { id: '4', nom: 'D', subjects: [{ code: 'M01', name: 'M', final: 'PDT', ras: [] }] },
        ]);

        expect(model.moduleStats[0].median).toBe(5);
        expect(model.moduleStats[0].average).toBe(6);
        expect(model.moduleStats[1].median).toBe(4);
        expect(model.moduleStats[0].alumnes).toEqual({
            approved: [{ nom: 'A', nota: '9' }, { nom: 'C', nota: '5' }],
            failed: [{ nom: 'B', nota: '4' }],
            pending: [{ nom: 'D', nota: 'PDT' }],
        });
        expect(model.moduleStats[1].alumnes.pending).toEqual([{ nom: 'C', nota: 'PDT' }]);
    });

    test('hauria de calcular els totals del grup i la distribució per mòduls suspesos', () => {
        const model = builder.construeixModelGrup(students);

        expect(model.totals).toEqual({
            students: 2,
            modules: 3,
            graded: 4,
            approved: 2,
            failed: 1,
            pending: 1,
            definitive: 3,
            provisional: 1,
            passRate: 50,
            average: 6,
            distribution: [
                { label: 'Cap mòdul suspès', count: 1 },
                { label: '1 mòdul suspès', count: 1 },
                { label: '2 mòduls suspesos', count: 0 },
                { label: '3 o més mòduls suspesos', count: 0 },
            ],
        });
    });

    test('hauria de retornar un model buit quan no hi ha alumnes', () => {
        const model = builder.construeixModelGrup(undefined);

        expect(model.modules).toEqual([]);
        expect(model.rows).toEqual([]);
        expect(model.totals).toMatchObject({ students: 0, modules: 0, graded: 0, passRate: null, average: null });
    });

    test('hauria d’obtenir els alumnes amb 8 o més a tots els mòduls, sense comptar els PQ, per mitjana descendent', () => {
        const subjects = notes => notes.map((nota, i) => ({ code: `M0${i + 1}`, name: `Mòdul ${i + 1}`, ...nota, ras: [] }));
        const model = builder.construeixModelGrup([
            { id: '1', nom: 'Nou', subjects: subjects([{ final: 9 }, { final: 9 }]) },
            { id: '2', nom: 'Just vuit', subjects: subjects([{ final: 10 }, { final: 8 }]) },
            { id: '3', nom: 'Millor', subjects: subjects([{ final: 10 }, { final: '', provisional: 9.5 }]) },
            { id: '4', nom: 'Pendent', subjects: subjects([{ final: 10 }, { final: 'PDT' }]) },
            { id: '5', nom: 'Sense notes', subjects: subjects([{ final: '' }, { final: '' }]) },
            { id: '6', nom: 'Amb PQ', subjects: subjects([{ final: 8 }, { final: 'PQ' }]) },
            { id: '7', nom: 'Suspès', subjects: subjects([{ final: 10 }, { final: 'NA' }]) },
            { id: '8', nom: 'Set', subjects: subjects([{ final: 10 }, { final: 7 }]) },
            { id: '9', nom: 'Només PQ', subjects: subjects([{ final: 'PQ' }]) },
        ]);

        expect(model.destacats).toEqual([
            { index: 2, nom: 'Millor', modules: 2, average: 9.75 },
            { index: 0, nom: 'Nou', modules: 2, average: 9 },
            { index: 1, nom: 'Just vuit', modules: 2, average: 9 },
            { index: 5, nom: 'Amb PQ', modules: 1, average: 8 },
        ]);
    });
});
