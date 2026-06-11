/* --------------------------------------------------------------------------
   CARBONWISE - PLATFORM CORE SCRIPT
   -------------------------------------------------------------------------- */

document.addEventListener('DOMContentLoaded', () => {
    // ----------------------------------------------------------------------
    // 1. STYLES / VIEWPORT & MOBILE DRAWER NAVIGATION
    // ----------------------------------------------------------------------
    const mobileNavToggle = document.getElementById('mobile-nav-toggle');
    const navMenu = document.getElementById('nav-menu');
    const navLinks = document.querySelectorAll('.nav-link');

    if (mobileNavToggle && navMenu) {
        mobileNavToggle.addEventListener('click', () => {
            mobileNavToggle.classList.toggle('active');
            navMenu.classList.toggle('active');
        });

        navLinks.forEach(link => {
            link.addEventListener('click', () => {
                mobileNavToggle.classList.remove('active');
                navMenu.classList.remove('active');
            });
        });
    }

    // ----------------------------------------------------------------------
    // 2. DARK/LIGHT THEME CONTROLLER
    // ----------------------------------------------------------------------
    const themeToggleBtn = document.getElementById('theme-toggle');
    
    themeToggleBtn.addEventListener('click', () => {
        const currentTheme = document.documentElement.getAttribute('data-theme');
        const newTheme = currentTheme === 'light' ? 'dark' : 'light';
        
        document.documentElement.setAttribute('data-theme', newTheme);
        localStorage.setItem('carbonwise-theme', newTheme);
    });

    // ----------------------------------------------------------------------
    // 3. CARBON CALCULATOR ENGINE
    // ----------------------------------------------------------------------
    
    // Carbon emission factors (kg CO2 per unit)
    const COEFFICIENTS = {
        carFuel: {
            petrol: 0.170, // kg CO2 per km
            diesel: 0.171,
            hybrid: 0.101,
            electric: 0.047,
            none: 0
        },
        publicTransport: 0.035, // kg CO2 per km (bus/train average)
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
    };

    // DOM Elements for Calculator
    const formSteps = document.querySelectorAll('.form-step-content');
    const stepDots = document.querySelectorAll('.step-dot');
    const btnPrev = document.getElementById('btn-prev');
    const btnNext = document.getElementById('btn-next');
    const form = document.getElementById('footprint-form');

    let currentStep = 1;
    const totalSteps = 5;

    // Step dots navigation
    stepDots.forEach(dot => {
        dot.addEventListener('click', () => {
            const targetStep = parseInt(dot.getAttribute('data-step'));
            if (targetStep < currentStep || isStepValid(currentStep)) {
                goToStep(targetStep);
            }
        });
    });

    if (btnNext && btnPrev) {
        btnNext.addEventListener('click', () => {
            if (currentStep < totalSteps) {
                if (isStepValid(currentStep)) {
                    goToStep(currentStep + 1);
                }
            } else {
                // Completed final step - check logged in status
                const isLoggedIn = !!localStorage.getItem('carbonwise_logged_in_user');
                if (!isLoggedIn) {
                    if (typeof showToast === 'function') {
                        showToast('Please sign in to save your results to your profile history!', 'warning');
                    }
                    if (typeof openLoginModal === 'function') {
                        openLoginModal();
                    }
                }
                calculateFullFootprint(true);
                document.getElementById('dashboard').scrollIntoView({ behavior: 'smooth' });
            }
        });

        btnPrev.addEventListener('click', () => {
            if (currentStep > 1) {
                goToStep(currentStep - 1);
            }
        });
    }

    function goToStep(step) {
        // Toggle Step Contents
        formSteps.forEach(fs => fs.classList.remove('active'));
        document.querySelector(`.form-step-content[data-step="${step}"]`).classList.add('active');

        // Toggle Step Dots indicator states
        stepDots.forEach(dot => {
            const dotStep = parseInt(dot.getAttribute('data-step'));
            dot.classList.remove('active');
            if (dotStep === step) {
                dot.classList.add('active');
            }
            if (dotStep < step) {
                dot.classList.add('completed');
            } else {
                dot.classList.remove('completed');
            }
        });

        currentStep = step;

        // Button Label Updates
        if (currentStep === 1) {
            btnPrev.disabled = true;
        } else {
            btnPrev.disabled = false;
        }

        if (currentStep === totalSteps) {
            btnNext.textContent = 'Lock Results';
        } else {
            btnNext.textContent = 'Next';
        }
    }

    function isStepValid(step) {
        // Range inputs and select elements are always valid as they contain initial fallbacks.
        // If there were text fields, we'd validate them here.
        return true;
    }

    // Sliders Live Update Listener
    const sliders = [
        { id: 'car-usage', valId: 'val-car-usage' },
        { id: 'public-transport', valId: 'val-public-transport' },
        { id: 'electricity-usage', valId: 'val-electricity-usage' },
        { id: 'online-purchases', valId: 'val-online-purchases' },
        { id: 'clothing-purchases', valId: 'val-clothing-purchases' },
        { id: 'waste-level', valId: 'val-waste-level' }
    ];

    sliders.forEach(sliderInfo => {
        const el = document.getElementById(sliderInfo.id);
        const valEl = document.getElementById(sliderInfo.valId);
        if (el && valEl) {
            el.addEventListener('input', () => {
                valEl.textContent = el.value;
                calculateFullFootprint(false); // Live update estimate sidebar
            });
        }
    });

    // Select/Radios changes trigger recalculations
    const selectors = [
        'fuel-type',
        'renewable-percent',
        'diet-type',
        'recycling-frequency'
    ];

    selectors.forEach(selectorName => {
        const elements = document.getElementsByName(selectorName);
        if (elements.length > 0) {
            elements.forEach(el => el.addEventListener('change', () => calculateFullFootprint(false)));
        } else {
            const el = document.getElementById(selectorName);
            if (el) el.addEventListener('change', () => calculateFullFootprint(false));
        }
    });

    // Main Calculations Core
    function calculateFullFootprint(isFinalSubmit = false) {
        // Inputs Retrieval
        const carUsage = parseFloat(document.getElementById('car-usage').value) || 0;
        const fuelType = document.getElementById('fuel-type').value;
        const publicTransport = parseFloat(document.getElementById('public-transport').value) || 0;
        
        const electricity = parseFloat(document.getElementById('electricity-usage').value) || 0;
        const renewablePercent = parseFloat(document.querySelector('input[name="renewable-percent"]:checked')?.value) || 0;
        
        const dietType = document.querySelector('input[name="diet-type"]:checked')?.value || 'mixed';
        
        const onlinePurchases = parseFloat(document.getElementById('online-purchases').value) || 0;
        const clothingPurchases = parseFloat(document.getElementById('clothing-purchases').value) || 0;
        
        const wasteBags = parseFloat(document.getElementById('waste-level').value) || 0;
        const recyclingFreq = document.querySelector('input[name="recycling-frequency"]:checked')?.value || 'never';

        // Calculation Math
        
        // 1. Transportation Emissions (kg CO2 / year)
        const carCoeff = COEFFICIENTS.carFuel[fuelType];
        const carEmissions = carUsage * 52 * carCoeff;
        const publicEmissions = publicTransport * 52 * COEFFICIENTS.publicTransport;
        const transportTotal = carEmissions + publicEmissions;

        // 2. Home Energy (kg CO2 / year)
        // Let's assume input units are roughly equivalent to $ or average energy consumption.
        // e.g. 1 unit = 5 kWh. Monthly Electricity = units * 5 * 12.
        const electricityKwh = electricity * 5 * 12;
        const baseEnergyEmissions = electricityKwh * COEFFICIENTS.electricity;
        const energyTotal = baseEnergyEmissions * (1 - (renewablePercent / 100));

        // 3. Food Habits (kg CO2 / year)
        const foodTotal = COEFFICIENTS.diet[dietType];

        // 4. Shopping Habits (kg CO2 / year)
        const onlineEmissions = onlinePurchases * 12 * COEFFICIENTS.shopping.package;
        const clothingEmissions = clothingPurchases * 12 * COEFFICIENTS.shopping.clothing;
        const shoppingTotal = onlineEmissions + clothingEmissions;

        // 5. Waste Management (kg CO2 / year)
        const baseWasteEmissions = wasteBags * 52 * COEFFICIENTS.waste.bag;
        const recycleMultiplier = COEFFICIENTS.waste.recycling[recyclingFreq];
        const wasteTotal = baseWasteEmissions * recycleMultiplier;

        // Grand Totals (kg CO2 / year)
        const totalAnnualKg = transportTotal + energyTotal + foodTotal + shoppingTotal + wasteTotal;
        const totalAnnualTons = totalAnnualKg / 1000;
        const totalMonthlyKg = totalAnnualKg / 12;

        // Carbon Score Calibration (0 to 100 - Higher is cleaner)
        // Target emissions is around 2,000 kg (Global goal). Maximum emissions can reach 25,000 kg.
        const carbonScore = Math.max(0, Math.min(100, Math.round(100 - (totalAnnualKg / 200))));

        // Impact Rating determine
        let ratingText = "Moderate";
        let ratingClass = "rating-medium";
        let ratingIndicator = "🟡 Moderate Impact";

        if (carbonScore >= 75) {
            ratingText = "Low";
            ratingClass = "rating-low";
            ratingIndicator = "🟢 Low Impact";
        } else if (carbonScore < 45) {
            ratingText = "High";
            ratingClass = "rating-high";
            ratingIndicator = "🔴 High Impact";
        }

        // --- UPDATE DYNAMIC VIEWS ---
        
        // Sidebar View updates
        const liveScoreEl = document.getElementById('live-score');
        const liveMonthlyCo2El = document.getElementById('live-monthly-co2');
        const liveAnnualCo2El = document.getElementById('live-annual-co2');
        const liveRatingBadge = document.getElementById('live-rating-badge');

        if (liveScoreEl) liveScoreEl.textContent = carbonScore;
        if (liveMonthlyCo2El) liveMonthlyCo2El.textContent = Math.round(totalMonthlyKg) + ' kg';
        if (liveAnnualCo2El) liveAnnualCo2El.textContent = totalAnnualTons.toFixed(1) + ' tons';
        if (liveRatingBadge) {
            liveRatingBadge.className = `rating-badge ${ratingClass}`;
            liveRatingBadge.textContent = ratingText + ' Impact';
        }

        // Update Gauge Ring dashoffset
        // Circumference = 2 * Math.PI * 50 = 314.16
        const gaugeCircle = document.querySelector('.gauge-fill');
        if (gaugeCircle) {
            const circumference = 314.16;
            const offset = circumference - (carbonScore / 100) * circumference;
            gaugeCircle.style.strokeDashoffset = offset;
            // Color grading for gauge
            if (carbonScore >= 75) {
                gaugeCircle.style.stroke = 'var(--primary-green)';
            } else if (carbonScore >= 45) {
                gaugeCircle.style.stroke = 'var(--accent-color)';
            } else {
                gaugeCircle.style.stroke = '#EF4444';
            }
        }

        // If locked/final submit, populate dashboard data & store locally
        if (isFinalSubmit) {
            const reportData = {
                score: carbonScore,
                monthlyKg: Math.round(totalMonthlyKg),
                annualTons: parseFloat(totalAnnualTons.toFixed(1)),
                ratingText: ratingText,
                ratingIndicator: ratingIndicator,
                categories: {
                    transport: Math.round(transportTotal),
                    energy: Math.round(energyTotal),
                    food: Math.round(foodTotal),
                    shopping: Math.round(shoppingTotal),
                    waste: Math.round(wasteTotal)
                },
                inputs: {
                    carUsage, fuelType, publicTransport, electricity, renewablePercent,
                    dietType, onlinePurchases, clothingPurchases, wasteBags, recyclingFreq
                }
            };

            // Save report
            localStorage.setItem('carbonwise-results', JSON.stringify(reportData));
            
            // Push to Dashboard views
            updateDashboardDOM(reportData);
            
            // Generate Personalized Tips
            generateRecommendations(reportData.categories);

            // Trigger Count-up Animations
            triggerVisualCounters(reportData.annualTons, reportData.monthlyKg);
        }
    }

    // Load initial data from localStorage if exists
    function loadSavedResults() {
        const saved = localStorage.getItem('carbonwise-results');
        if (saved) {
            try {
                const data = JSON.parse(saved);
                
                // Repopulate form inputs
                document.getElementById('car-usage').value = data.inputs.carUsage || 150;
                document.getElementById('val-car-usage').textContent = data.inputs.carUsage || 150;
                
                document.getElementById('fuel-type').value = data.inputs.fuelType || 'petrol';
                
                document.getElementById('public-transport').value = data.inputs.publicTransport || 40;
                document.getElementById('val-public-transport').textContent = data.inputs.publicTransport || 40;
                
                document.getElementById('electricity-usage').value = data.inputs.electricity || 120;
                document.getElementById('val-electricity-usage').textContent = data.inputs.electricity || 120;
                
                // Renewable energy radio button check
                const renRadio = document.querySelector(`input[name="renewable-percent"][value="${data.inputs.renewablePercent || 0}"]`);
                if (renRadio) renRadio.checked = true;
                
                // Diet radio button check
                const dietRadio = document.querySelector(`input[name="diet-type"][value="${data.inputs.dietType || 'mixed'}"]`);
                if (dietRadio) dietRadio.checked = true;
                
                document.getElementById('online-purchases').value = data.inputs.onlinePurchases || 5;
                document.getElementById('val-online-purchases').textContent = data.inputs.onlinePurchases || 5;
                
                document.getElementById('clothing-purchases').value = data.inputs.clothingPurchases || 2;
                document.getElementById('val-clothing-purchases').textContent = data.inputs.clothingPurchases || 2;
                
                document.getElementById('waste-level').value = data.inputs.wasteBags || 3;
                document.getElementById('val-waste-level').textContent = data.inputs.wasteBags || 3;
                
                // Recycling frequency radio check
                const recRadio = document.querySelector(`input[name="recycling-frequency"][value="${data.inputs.recyclingFreq || 'never'}"]`);
                if (recRadio) recRadio.checked = true;

                // Sync live estimates & sidebar gauge
                calculateFullFootprint(false);

                // Populate main dashboard UI elements
                updateDashboardDOM(data);
                generateRecommendations(data.categories);
                triggerVisualCounters(data.annualTons, data.monthlyKg);
            } catch (err) {
                console.error("Error parsing saved carbon footprint", err);
                calculateFullFootprint(false);
            }
        } else {
            // Default setup
            calculateFullFootprint(false);
        }
    }


    // ----------------------------------------------------------------------
    // 4. RESULTS DASHBOARD VISUALS (SVG Donut & Bar Charts)
    // ----------------------------------------------------------------------
    
    function updateDashboardDOM(data) {
        document.getElementById('dash-score').textContent = data.score;
        document.getElementById('dash-monthly-co2').textContent = data.monthlyKg;
        document.getElementById('dash-annual-co2').textContent = data.annualTons.toFixed(1);
        
        const ratingTextEl = document.getElementById('dash-rating-text');
        const ratingBadgeContainer = document.getElementById('dash-rating-badge-container');
        
        if (ratingTextEl && ratingBadgeContainer) {
            ratingTextEl.textContent = data.ratingText;
            ratingTextEl.className = 'stat-value';
            
            if (data.score >= 75) {
                ratingTextEl.classList.add('text-green');
                ratingBadgeContainer.innerHTML = '🟢 Optimal range';
            } else if (data.score >= 45) {
                ratingTextEl.style.color = 'var(--accent-color)';
                ratingBadgeContainer.innerHTML = '🟡 Moderate range';
            } else {
                ratingTextEl.style.color = '#EF4444';
                ratingBadgeContainer.innerHTML = '🔴 High warning range';
            }
        }

        // Draw custom comparative charts
        const youBar = document.getElementById('bar-you');
        const youBarVal = document.getElementById('bar-val-you');
        if (youBar && youBarVal) {
            const maxVal = 15.5; // USA Average
            const percent = Math.min(100, Math.round((data.annualTons / maxVal) * 100));
            youBar.style.width = percent + '%';
            youBarVal.textContent = data.annualTons.toFixed(1) + ' tons';
        }

        // Draw Donut Chart
        drawDonutChart(data.categories);
    }

    function drawDonutChart(categories) {
        const svgDonut = document.getElementById('svg-donut');
        const legendContainer = document.getElementById('donut-legend');
        const totalValEl = document.getElementById('donut-total-val');

        if (!svgDonut || !legendContainer) return;

        // Total emissions sum
        const total = Object.values(categories).reduce((sum, v) => sum + v, 0);
        if (totalValEl) totalValEl.textContent = Math.round(total);

        // Colors dictionary matching categories
        const catConfig = {
            transport: { label: 'Transportation', color: '#22C55E', icon: '🚗' },
            energy: { label: 'Household Energy', color: '#16A34A', icon: '⚡' },
            food: { label: 'Diet & Food', color: '#84CC16', icon: '🥦' },
            shopping: { label: 'Shopping', color: '#3B82F6', icon: '🛒' },
            waste: { label: 'Waste Disposal', color: '#EAB308', icon: '🗑️' }
        };

        // Clear existing slices & legend
        svgDonut.innerHTML = '<circle cx="50" cy="50" r="38" fill="transparent" stroke="var(--bg-card)" stroke-width="12"></circle>';
        legendContainer.innerHTML = '';

        // Calculate and draw slices
        let accumulatedAngle = 0;
        const circumference = 2 * Math.PI * 38; // 238.76

        for (const [key, value] of Object.entries(categories)) {
            if (value <= 0) continue;

            const slicePercent = value / total;
            const sliceLength = slicePercent * circumference;
            const config = catConfig[key] || { label: key, color: '#6B7280', icon: '🌱' };

            // Donut circle slice path SVG
            const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
            circle.setAttribute('class', 'donut-slice');
            circle.setAttribute('cx', '50');
            circle.setAttribute('cy', '50');
            circle.setAttribute('r', '38');
            circle.setAttribute('fill', 'transparent');
            circle.setAttribute('stroke', config.color);
            circle.setAttribute('stroke-width', '12');
            circle.setAttribute('stroke-dasharray', `${sliceLength.toFixed(2)} ${circumference.toFixed(2)}`);
            circle.setAttribute('stroke-dashoffset', '0');
            circle.setAttribute('transform', `rotate(${accumulatedAngle - 90}, 50, 50)`);

            // Hover tooltip titles
            const title = document.createElementNS('http://www.w3.org/2000/svg', 'title');
            title.textContent = `${config.label}: ${value} kg (${Math.round(slicePercent * 100)}%)`;
            circle.appendChild(title);

            svgDonut.appendChild(circle);

            // Draw Legend Row item
            const legendRow = document.createElement('div');
            legendRow.className = 'legend-item';
            legendRow.innerHTML = `
                <span class="legend-dot" style="background-color: ${config.color}"></span>
                <span class="legend-label">${config.icon} ${config.label}</span>
                <span class="legend-val">${Math.round(value)} kg (${Math.round(slicePercent * 100)}%)</span>
            `;
            legendContainer.appendChild(legendRow);

            accumulatedAngle += slicePercent * 360;
        }
    }


    // ----------------------------------------------------------------------
    // 5. PERSONALIZED RECOMMENDATIONS ENGINE
    // ----------------------------------------------------------------------
    
    function generateRecommendations(categories) {
        const container = document.getElementById('recommendations-container');
        if (!container) return;

        container.innerHTML = '';

        // Standard Advice Library based on impact
        const recommendationsDb = {
            transport: {
                title: "Optimize Commutes & Flights",
                desc: "Your travel emissions represent a key target. Swap 2 weekly vehicle commutes with bus/train models or bicycles. Ensure tires are properly inflated to optimize fuel efficiency.",
                icon: "🚗",
                points: 50,
                priority: "high"
            },
            energy: {
                title: "Efficiency Upgrades & LEDs",
                desc: "Household power usage is elevated. Swap filament bulbs for energy-saving LEDs, configure thermostats 2° cooler, and shut off power strips to eliminate vampire load.",
                icon: "⚡",
                points: 40,
                priority: "high"
            },
            food: {
                title: "Adopt Plant-Forward Menus",
                desc: "High agricultural emissions. Intermixing plant-based dishes (e.g., beans, lentils) in place of beef and pork just 2 days a week drastically cuts your annual carbon footprint.",
                icon: "🥦",
                points: 60,
                priority: "high"
            },
            shopping: {
                title: "Conscious Buying & Thrift",
                desc: "Your consumption levels add material production footprints. Buy high-durability apparel or look into circular second-hand thrifting, and bundle online deliveries.",
                icon: "🛒",
                points: 30,
                priority: "medium"
            },
            waste: {
                title: "Zero Waste & Composting",
                desc: "Reduce landfill waste decay. Set up home composting for food peelings and recycle cardboard, bottles, and metals strictly. This reduces waste volume by half.",
                icon: "🗑️",
                points: 40,
                priority: "medium"
            }
        };

        // Sort categories by highest emission values
        const sortedCats = Object.entries(categories)
            .sort((a, b) => b[1] - a[1]) // highest first
            .filter(item => item[1] > 0); // only values > 0

        if (sortedCats.length === 0) {
            container.innerHTML = `
                <div class="empty-rec-state text-center">
                    <p>No major emission categories identified. Complete the calculator to get custom recommendations!</p>
                </div>
            `;
            return;
        }

        // Take top 3 recommendations based on impact priorities
        sortedCats.slice(0, 3).forEach(([key, val], idx) => {
            const data = recommendationsDb[key];
            if (!data) return;

            const card = document.createElement('div');
            card.className = `rec-card glass-panel animate-reveal ${idx === 0 ? 'rec-high-impact' : 'rec-med-impact'}`;
            card.innerHTML = `
                <div class="rec-card-header">
                    <span class="rec-category-icon">${data.icon}</span>
                    <h4>${data.title}</h4>
                    <span class="rec-badge" style="background: ${idx === 0 ? 'rgba(239, 68, 68, 0.12); color: #EF4444' : 'rgba(34, 197, 94, 0.12); color: var(--primary-green)'}">
                        ${idx === 0 ? 'Top Action' : 'Recommendation'}
                    </span>
                </div>
                <p>${data.desc}</p>
                <span class="rec-points">🎯 +${data.points} Sustainability Points potential</span>
            `;

            container.appendChild(card);
            
            // Trigger animation class slightly delayed
            setTimeout(() => {
                card.classList.add('revealed');
            }, 50 * idx);
        });
    }


    // ----------------------------------------------------------------------
    // 6. SUSTAINABILITY CHALLENGES & GAMIFICATION
    // ----------------------------------------------------------------------
    
    const challengeCheckboxes = document.querySelectorAll('.challenge-checkbox');
    const pointsTotalEl = document.getElementById('points-total');
    const challengesPctEl = document.getElementById('challenges-pct');
    const progressFill = document.getElementById('challenges-progress-fill');
    const badgeContainer = document.getElementById('badge-container');

    const CHALLENGES_CONFIG = {
        'car-free': { points: 50, badge: '🚗' },
        'plastic-free': { points: 75, badge: '🥤' },
        'energy-saver': { points: 40, badge: '💡' },
        'water-conserv': { points: 60, badge: '💧' }
    };

    // Initialize/Draw standard badge placeholder icons in the panel
    function setupBadgeShowcase() {
        if (!badgeContainer) return;
        badgeContainer.innerHTML = '';
        
        const badgesDef = [
            { id: 'starter', icon: '🌱', title: 'Eco Starter Badge (1 Challenge Completed)' },
            { id: 'champion', icon: '🏆', title: 'Green Champion Badge (3 Challenges Completed)' },
            { id: 'hero', icon: '🌍', title: 'Net Zero Hero Badge (All Challenges Completed)' }
        ];

        badgesDef.forEach(b => {
            const badgeEl = document.createElement('div');
            badgeEl.className = 'badge-icon';
            badgeEl.id = `badge-${b.id}`;
            badgeEl.innerHTML = b.icon;
            badgeEl.title = b.title;
            badgeContainer.appendChild(badgeEl);
        });
    }

    setupBadgeShowcase();

    // Checkbox triggers
    challengeCheckboxes.forEach(checkbox => {
        checkbox.addEventListener('change', (e) => {
            const isLoggedIn = !!localStorage.getItem('carbonwise_logged_in_user');
            if (!isLoggedIn) {
                checkbox.checked = !checkbox.checked; // revert
                if (typeof showToast === 'function') {
                    showToast('Please sign in to complete challenges and earn points!', 'warning');
                }
                if (typeof openLoginModal === 'function') {
                    openLoginModal();
                }
                return;
            }
            
            const card = checkbox.closest('.challenge-card');
            const challengeId = card.getAttribute('data-id');
            
            if (checkbox.checked) {
                card.classList.add('completed');
            } else {
                card.classList.remove('completed');
            }

            updateChallengesProgress();
        });
    });

    function updateChallengesProgress() {
        let completedCount = 0;
        let points = 0;
        const totalChallenges = challengeCheckboxes.length;
        const completedIds = [];

        challengeCheckboxes.forEach(box => {
            const card = box.closest('.challenge-card');
            const id = card.getAttribute('data-id');
            if (box.checked) {
                completedCount++;
                points += CHALLENGES_CONFIG[id].points;
                completedIds.push(id);
            }
        });

        // Compute Completion Percent
        const completionPct = totalChallenges > 0 ? Math.round((completedCount / totalChallenges) * 100) : 0;
        
        // Update values in DOM
        if (pointsTotalEl) pointsTotalEl.textContent = points;
        if (challengesPctEl) challengesPctEl.textContent = completionPct + '%';
        if (progressFill) progressFill.style.width = completionPct + '%';

        // Unlock badges dynamically
        const badgeStarter = document.getElementById('badge-starter');
        const badgeChampion = document.getElementById('badge-champion');
        const badgeHero = document.getElementById('badge-hero');

        if (badgeStarter) {
            if (completedCount >= 1) {
                badgeStarter.classList.add('unlocked');
            } else {
                badgeStarter.classList.remove('unlocked');
            }
        }

        if (badgeChampion) {
            if (completedCount >= 3) {
                badgeChampion.classList.add('unlocked');
            } else {
                badgeChampion.classList.remove('unlocked');
            }
        }

        if (badgeHero) {
            if (completedCount === totalChallenges) {
                badgeHero.classList.add('unlocked');
            } else {
                badgeHero.classList.remove('unlocked');
            }
        }

        // Save progress in localStorage
        const saveState = {
            completedIds,
            points
        };
        localStorage.setItem('carbonwise-challenges', JSON.stringify(saveState));
    }

    function loadSavedChallenges() {
        const saved = localStorage.getItem('carbonwise-challenges');
        if (saved) {
            try {
                const data = JSON.parse(saved);
                data.completedIds.forEach(id => {
                    const card = document.querySelector(`.challenge-card[data-id="${id}"]`);
                    if (card) {
                        card.classList.add('completed');
                        const checkbox = card.querySelector('.challenge-checkbox');
                        if (checkbox) checkbox.checked = true;
                    }
                });
                updateChallengesProgress();
            } catch (err) {
                console.error("Error loading challenge progress", err);
            }
        }
    }


    // ----------------------------------------------------------------------
    // 7. IMPACT VISUALIZATION METRICS COUNTER ANIMATION
    // ----------------------------------------------------------------------
    
    function triggerVisualCounters(annualTons, monthlyKg) {
        // Calculations equivalents:
        // 1 mature tree absorbs approx 22kg CO2 / year.
        const treesTarget = Math.round((annualTons * 1000) / 21.8);
        
        // 1 average standard home consumes energy footprint of ~6 tons CO2 annually.
        const homesTarget = parseFloat((annualTons / 6.0).toFixed(1));
        
        // average petrol vehicle drives ~12,000 km to emit 2 tons. 1 ton = 6000 km.
        const milesTarget = Math.round(annualTons * 6);

        // Animate count-up
        animateCount('visual-trees', 0, treesTarget, 1500, false);
        animateCount('visual-homes', 0, homesTarget, 1500, true);
        animateCount('visual-miles', 0, milesTarget, 1500, false);
    }

    function animateCount(elementId, start, end, duration, isFloat = false) {
        const obj = document.getElementById(elementId);
        if (!obj) return;

        let startTimestamp = null;
        const step = (timestamp) => {
            if (!startTimestamp) startTimestamp = timestamp;
            const progress = Math.min((timestamp - startTimestamp) / duration, 1);
            
            const currentVal = progress * (end - start) + start;
            if (isFloat) {
                obj.textContent = currentVal.toFixed(1);
            } else {
                obj.textContent = Math.floor(currentVal);
            }

            if (progress < 1) {
                window.requestAnimationFrame(step);
            } else {
                obj.textContent = isFloat ? end.toFixed(1) : end;
            }
        };
        window.requestAnimationFrame(step);
    }


    // ----------------------------------------------------------------------
    // 8. EDUCATION HUB EXPANSIONS (ACCORDION CARDS)
    // ----------------------------------------------------------------------
    
    const eduExpandBtns = document.querySelectorAll('.btn-expand');
    const eduCollapseBtns = document.querySelectorAll('.btn-collapse');

    eduExpandBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const card = btn.closest('.edu-card');
            // Collapse any currently open card first to maintain grid sanity
            document.querySelectorAll('.edu-card.expanded').forEach(c => {
                if (c !== card) c.classList.remove('expanded');
            });
            card.classList.toggle('expanded');
        });
    });

    eduCollapseBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const card = btn.closest('.edu-card');
            card.classList.remove('expanded');
        });
    });


    // ----------------------------------------------------------------------
    // 9. SCROLL REVEAL ACTIONS
    // ----------------------------------------------------------------------
    const revealElements = document.querySelectorAll('.animate-reveal');

    const revealObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('revealed');
                // Optional: stop observing once revealed to retain stability
                observer.unobserve(entry.target);
            }
        });
    }, {
        root: null, // viewport
        threshold: 0.1, // 10% visible triggers
        rootMargin: "0px 0px -50px 0px" // trigger slightly before entry
    });

    revealElements.forEach(el => revealObserver.observe(el));


    // ----------------------------------------------------------------------
    // 10. CONTACT FORM VALIDATOR & SUCCESS MODULE
    // ----------------------------------------------------------------------
    const contactForm = document.getElementById('contact-form');
    const successOverlay = document.getElementById('success-overlay');
    const successCloseBtn = document.getElementById('btn-success-close');

    if (contactForm) {
        contactForm.addEventListener('submit', (e) => {
            e.preventDefault();
            
            if (validateContactForm()) {
                // Mock success animation
                if (successOverlay) {
                    successOverlay.classList.add('show');
                }
            }
        });
    }

    if (successCloseBtn) {
        successCloseBtn.addEventListener('click', () => {
            if (successOverlay) {
                successOverlay.classList.remove('show');
            }
            if (contactForm) {
                contactForm.reset();
                clearValidationMarkers();
            }
        });
    }

    function validateContactForm() {
        let isValid = true;
        const nameInput = document.getElementById('contact-name');
        const emailInput = document.getElementById('contact-email');
        const messageInput = document.getElementById('contact-message');

        const errName = document.getElementById('err-name');
        const errEmail = document.getElementById('err-email');
        const errMessage = document.getElementById('err-message');

        // Clear previous states
        clearValidationMarkers();

        // Validate Name
        if (!nameInput.value.trim()) {
            nameInput.classList.add('invalid');
            if (errName) errName.style.display = 'block';
            isValid = false;
        }

        // Validate Email
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailInput.value.trim() || !emailRegex.test(emailInput.value)) {
            emailInput.classList.add('invalid');
            if (errEmail) errEmail.style.display = 'block';
            isValid = false;
        }

        // Validate Message
        if (!messageInput.value.trim()) {
            messageInput.classList.add('invalid');
            if (errMessage) errMessage.style.display = 'block';
            isValid = false;
        }

        return isValid;
    }

    function clearValidationMarkers() {
        const fields = ['contact-name', 'contact-email', 'contact-message'];
        fields.forEach(f => {
            const el = document.getElementById(f);
            if (el) el.classList.remove('invalid');
        });

        const errorSpans = ['err-name', 'err-email', 'err-message'];
        errorSpans.forEach(span => {
            const el = document.getElementById(span);
            if (el) el.style.display = 'none';
        });
    }

    // ----------------------------------------------------------------------
    // 12. LOGIN & USER SESSION MODULE (MOCK LOCALHOST NO VERIFICATION)
    // ----------------------------------------------------------------------
    
    // DOM Elements for Login Flow
    const loginOverlay = document.getElementById('login-modal-overlay');
    const loginCloseBtn = document.getElementById('login-modal-close');
    const navLoginBtn = document.getElementById('nav-login-btn');
    const navLogoutBtn = document.getElementById('nav-logout-btn');
    const navUserProfile = document.getElementById('nav-user-profile');
    const navUserName = document.getElementById('nav-user-name');
    const loginForm = document.getElementById('login-form');
    const guestBtn = document.getElementById('login-guest-btn');
    const toastContainer = document.getElementById('toast-container');

    // Global Functions for use inside intercepts
    window.openLoginModal = function() {
        if (loginOverlay) {
            loginOverlay.classList.add('show');
        }
    };

    window.closeLoginModal = function() {
        if (loginOverlay) {
            loginOverlay.classList.remove('show');
        }
    };

    window.showToast = function(message, type = 'success') {
        if (!toastContainer) return;
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        
        let icon = '📢';
        if (type === 'success') icon = '✅';
        if (type === 'warning') icon = '⚠️';
        if (type === 'error') icon = '❌';

        toast.innerHTML = `
            <span class="toast-icon">${icon}</span>
            <span class="toast-message">${message}</span>
        `;
        toastContainer.appendChild(toast);

        // Remove toast from DOM after animations complete
        setTimeout(() => {
            toast.remove();
        }, 3800);
    };

    // Toggle Modal View
    if (navLoginBtn) {
        navLoginBtn.addEventListener('click', window.openLoginModal);
    }

    if (loginCloseBtn) {
        loginCloseBtn.addEventListener('click', window.closeLoginModal);
    }

    if (loginOverlay) {
        loginOverlay.addEventListener('click', (e) => {
            if (e.target === loginOverlay) {
                window.closeLoginModal();
            }
        });
    }

    // Submit handler (Mock Auth - No verification needed)
    if (loginForm) {
        loginForm.addEventListener('submit', (e) => {
            e.preventDefault();
            
            const emailInput = document.getElementById('login-email').value || 'green_warrior';
            // Extract a username from email if they entered one, else use raw input
            let displayName = emailInput.split('@')[0];
            
            // Limit length for UI aesthetics
            if (displayName.length > 15) {
                displayName = displayName.substring(0, 15) + '...';
            }

            // Save to localStorage
            const userObj = { name: displayName, email: emailInput };
            localStorage.setItem('carbonwise_logged_in_user', JSON.stringify(userObj));
            
            // Sync UI
            syncUserNavbarState();
            window.closeLoginModal();
            window.showToast(`Logged in successfully! Welcome back, ${displayName}!`, 'success');
        });
    }

    // Guest login helper
    if (guestBtn) {
        guestBtn.addEventListener('click', (e) => {
            e.preventDefault();
            const guestUser = { name: 'Guest User', email: 'guest@carbonwise.org' };
            localStorage.setItem('carbonwise_logged_in_user', JSON.stringify(guestUser));
            syncUserNavbarState();
            window.closeLoginModal();
            window.showToast('Logged in as Guest User.', 'success');
        });
    }

    // Logout handler
    if (navLogoutBtn) {
        navLogoutBtn.addEventListener('click', () => {
            localStorage.removeItem('carbonwise_logged_in_user');
            syncUserNavbarState();
            window.showToast('Logged out successfully. See you soon, green warrior!', 'success');
        });
    }

    // Sync navbar UI state based on localStorage user existence
    function syncUserNavbarState() {
        const savedUser = localStorage.getItem('carbonwise_logged_in_user');
        if (savedUser) {
            try {
                const user = JSON.parse(savedUser);
                if (navUserName) navUserName.textContent = user.name;
                if (navUserProfile) navUserProfile.style.display = 'flex';
                if (navLoginBtn) navLoginBtn.style.display = 'none';
            } catch (err) {
                console.error("Error syncing user session", err);
                clearSessionUI();
            }
        } else {
            clearSessionUI();
        }
    }

    function clearSessionUI() {
        if (navUserProfile) navUserProfile.style.display = 'none';
        if (navLoginBtn) navLoginBtn.style.display = 'inline-flex';
    }

    // Sync state immediately on page load
    syncUserNavbarState();

    // ----------------------------------------------------------------------
    // 11. BOOTSTRAPPING APPLICATIONS STATES
    // ----------------------------------------------------------------------
    loadSavedResults();
    loadSavedChallenges();
});
