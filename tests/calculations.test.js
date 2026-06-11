const test = require('node:test');
const assert = require('node:assert');
const Calculations = require('../calculations.js');

test('Emissions Engine Calculations', async (t) => {
    await t.test('COEFFICIENTS should exist', () => {
        assert.ok(Calculations.COEFFICIENTS);
        assert.ok(Calculations.COEFFICIENTS.carFuel);
        assert.ok(Calculations.COEFFICIENTS.diet);
    });

    await t.test('calculateTransport should calculate correct values', () => {
        // Petrol car emissions: 150 km * 52 weeks * 0.170 = 1326
        // Public transport: 40 km * 52 weeks * 0.035 = 72.8
        // Total = 1398.8
        const transport = Calculations.calculateTransport(150, 'petrol', 40);
        assert.ok(Math.abs(transport - 1398.8) < 0.01);
    });

    await t.test('calculateEnergy should compute clean energy correctly', () => {
        // electricity = 120, renewable = 50%
        // electricityKwh = 120 * 5 * 12 = 7200
        // base = 7200 * 0.385 = 2772
        // with 50% renewable = 1386
        const energyHalfRenewable = Calculations.calculateEnergy(120, 50);
        assert.ok(Math.abs(energyHalfRenewable - 1386) < 0.01);

        const energyFullRenewable = Calculations.calculateEnergy(120, 100);
        assert.strictEqual(energyFullRenewable, 0);
    });

    await t.test('calculateDiet should resolve diet footprint coefficients', () => {
        assert.strictEqual(Calculations.calculateDiet('vegan'), 700);
        assert.strictEqual(Calculations.calculateDiet('vegetarian'), 1100);
        assert.strictEqual(Calculations.calculateDiet('heavy-meat'), 2900);
        assert.strictEqual(Calculations.calculateDiet('mixed'), 1700);
    });

    await t.test('calculateShopping should compute packaging and clothing footprint correctly', () => {
        // online = 5 * 12 * 4.5 = 270
        // clothing = 2 * 12 * 15 = 360
        // Total = 630
        const shopping = Calculations.calculateShopping(5, 2);
        assert.strictEqual(shopping, 630);
    });

    await t.test('calculateWaste should scale waste by recycling habits', () => {
        // waste bags = 3 * 52 * 8.0 = 1248
        // recycling: never = 1.0 multiplier -> 1248
        // recycling: always = 0.40 multiplier -> 499.2
        const wasteNever = Calculations.calculateWaste(3, 'never');
        assert.strictEqual(wasteNever, 1248);

        const wasteAlways = Calculations.calculateWaste(3, 'always');
        assert.ok(Math.abs(wasteAlways - 499.2) < 0.01);
    });

    await t.test('calculateScore should return scores within 0-100 range', () => {
        const scoreLowEmissions = Calculations.calculateScore(1000);
        const scoreHighEmissions = Calculations.calculateScore(30000);
        assert.ok(scoreLowEmissions >= 0 && scoreLowEmissions <= 100);
        assert.strictEqual(scoreHighEmissions, 0);
    });

    await t.test('getRating should determine correct categories', () => {
        assert.strictEqual(Calculations.getRating(80).text, 'Low');
        assert.strictEqual(Calculations.getRating(60).text, 'Moderate');
        assert.strictEqual(Calculations.getRating(30).text, 'High');
    });

    await t.test('calculateAll should aggregate and output structured results', () => {
        const inputs = {
            carUsage: 150,
            fuelType: 'petrol',
            publicTransport: 40,
            electricity: 120,
            renewablePercent: 0,
            dietType: 'mixed',
            onlinePurchases: 5,
            clothingPurchases: 2,
            wasteBags: 3,
            recyclingFreq: 'never'
        };

        const results = Calculations.calculateAll(inputs);
        assert.ok(results.score !== undefined);
        assert.ok(results.monthlyKg > 0);
        assert.ok(results.annualTons > 0);
        assert.ok(results.categories);
        assert.strictEqual(results.categories.shopping, 630);
    });
});
