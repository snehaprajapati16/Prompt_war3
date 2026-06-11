/* --------------------------------------------------------------------------
   CARBONWISE - EMISSIONS ENGINE
   -------------------------------------------------------------------------- */

const Calculations = {
    COEFFICIENTS: {
        carFuel: {
            petrol: 0.170, // kg CO2 per km
            diesel: 0.171,
            hybrid: 0.101,
            electric: 0.047,
            none: 0
        },
        publicTransport: 0.035, // kg CO2 per km
        electricity: 0.385,    // kg CO2 per kWh unit
        diet: {
            'heavy-meat': 2900, // kg CO2 per year
            mixed: 1700,
            vegetarian: 1100,
            vegan: 700
        },
        shopping: {
            package: 4.5,     // kg CO2 per package
            clothing: 15.0    // kg CO2 per apparel item
        },
        waste: {
            bag: 8.0,         // kg CO2 per 30L bag weekly (annualized)
            recycling: {
                never: 1.0,
                sometimes: 0.75, // 25% reduction
                always: 0.40     // 60% reduction
            }
        }
    },

    /**
     * Calculates annual CO2 emissions for transportation (kg CO2 / year)
     */
    calculateTransport: function(carUsage, fuelType, publicTransport) {
        const carCoeff = this.COEFFICIENTS.carFuel[fuelType] || 0;
        const carEmissions = carUsage * 52 * carCoeff;
        const publicEmissions = publicTransport * 52 * this.COEFFICIENTS.publicTransport;
        return carEmissions + publicEmissions;
    },

    /**
     * Calculates annual CO2 emissions for household energy (kg CO2 / year)
     */
    calculateEnergy: function(electricity, renewablePercent) {
        // 1 unit = 5 kWh. Monthly Electricity = units * 5 * 12.
        const electricityKwh = electricity * 5 * 12;
        const baseEnergyEmissions = electricityKwh * this.COEFFICIENTS.electricity;
        return baseEnergyEmissions * (1 - (renewablePercent / 100));
    },

    /**
     * Calculates annual CO2 emissions for diet preference (kg CO2 / year)
     */
    calculateDiet: function(dietType) {
        return this.COEFFICIENTS.diet[dietType] || this.COEFFICIENTS.diet['mixed'];
    },

    /**
     * Calculates annual CO2 emissions for shopping habits (kg CO2 / year)
     */
    calculateShopping: function(onlinePurchases, clothingPurchases) {
        const onlineEmissions = onlinePurchases * 12 * this.COEFFICIENTS.shopping.package;
        const clothingEmissions = clothingPurchases * 12 * this.COEFFICIENTS.shopping.clothing;
        return onlineEmissions + clothingEmissions;
    },

    /**
     * Calculates annual CO2 emissions for waste management (kg CO2 / year)
     */
    calculateWaste: function(wasteBags, recyclingFreq) {
        const baseWasteEmissions = wasteBags * 52 * this.COEFFICIENTS.waste.bag;
        const recycleMultiplier = this.COEFFICIENTS.waste.recycling[recyclingFreq] || 1.0;
        return baseWasteEmissions * recycleMultiplier;
    },

    /**
     * Calibrates a carbon score from 0 to 100 based on total annual kg CO2.
     * Higher score is cleaner (better).
     */
    calculateScore: function(totalAnnualKg) {
        return Math.max(0, Math.min(100, Math.round(100 - (totalAnnualKg / 200))));
    },

    /**
     * Determines the impact rating details based on carbon score.
     */
    getRating: function(score) {
        if (score >= 75) {
            return {
                text: "Low",
                class: "rating-low",
                indicator: "🟢 Low Impact"
            };
        } else if (score < 45) {
            return {
                text: "High",
                class: "rating-high",
                indicator: "🔴 High Impact"
            };
        } else {
            return {
                text: "Moderate",
                class: "rating-medium",
                indicator: "🟡 Moderate Impact"
            };
        }
    },

    /**
     * Aggregates all emissions calculations
     */
    calculateAll: function(inputs) {
        const transport = this.calculateTransport(inputs.carUsage, inputs.fuelType, inputs.publicTransport);
        const energy = this.calculateEnergy(inputs.electricity, inputs.renewablePercent);
        const food = this.calculateDiet(inputs.dietType);
        const shopping = this.calculateShopping(inputs.onlinePurchases, inputs.clothingPurchases);
        const waste = this.calculateWaste(inputs.wasteBags, inputs.recyclingFreq);

        const totalAnnualKg = transport + energy + food + shopping + waste;
        const totalAnnualTons = totalAnnualKg / 1000;
        const totalMonthlyKg = totalAnnualKg / 12;
        const score = this.calculateScore(totalAnnualKg);
        const rating = this.getRating(score);

        return {
            score,
            monthlyKg: Math.round(totalMonthlyKg),
            annualTons: parseFloat(totalAnnualTons.toFixed(1)),
            ratingText: rating.text,
            ratingClass: rating.class,
            ratingIndicator: rating.indicator,
            categories: {
                transport: Math.round(transport),
                energy: Math.round(energy),
                food: Math.round(food),
                shopping: Math.round(shopping),
                waste: Math.round(waste)
            }
        };
    }
};

// Export for Node/Jest testing environment
if (typeof module !== 'undefined' && module.exports) {
    module.exports = Calculations;
}
