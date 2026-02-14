// Mock the architecture dependency
jest.mock('../calculated-pid-architecture', () => ({
    MATH_OPERATIONS: {
        '+': { precedence: 1, associativity: 'left' },
        '-': { precedence: 1, associativity: 'left' },
        '*': { precedence: 2, associativity: 'left' },
        '/': { precedence: 2, associativity: 'left' },
        '^': { precedence: 3, associativity: 'right' }
    },
    MATH_FUNCTIONS: {
        'sqrt': { args: 1 },
        'pow': { args: 2 },
        'sin': { args: 1 },
        'cos': { args: 1 },
        'abs': { args: 1 },
        'min': { args: -1 },
        'max': { args: -1 },
        'avg': { args: -1 },
        'if': { args: 3 }
    },
    FORMULA_ENGINE_CONFIG: {
        parser: {
            variablePattern: /\${([^}]+)}/g
        },
        validator: {
            checkRangeOverflow: true,
            maxResultValue: 1e10,
            minResultValue: -1e10
        },
        errorHandling: {
            logErrors: false,
            throwOnError: false,
            defaultErrorValue: 0
        }
    }
}));

const FormulaEngine = require('../formula-engine');

describe('FormulaEngine', () => {
    let engine;

    beforeEach(() => {
        engine = new FormulaEngine();
    });

    describe('Basic Arithmetic Operations', () => {
        test('should evaluate simple addition', () => {
            const result = engine.evaluate('2 + 3');
            expect(result).toBe(5);
        });

        test('should evaluate subtraction', () => {
            const result = engine.evaluate('10 - 4');
            expect(result).toBe(6);
        });

        test('should evaluate multiplication', () => {
            const result = engine.evaluate('6 * 7');
            expect(result).toBe(42);
        });

        test('should evaluate division', () => {
            const result = engine.evaluate('15 / 3');
            expect(result).toBe(5);
        });

        test('should handle operator precedence', () => {
            const result = engine.evaluate('2 + 3 * 4');
            expect(result).toBe(14); // Should be 2 + (3 * 4) = 14, not (2 + 3) * 4 = 20
        });

        test('should handle parentheses', () => {
            const result = engine.evaluate('(2 + 3) * 4');
            expect(result).toBe(20);
        });
    });

    describe('Variable Substitution', () => {
        test('should substitute single variable', () => {
            const result = engine.evaluate('${x} + 5', { x: 10 });
            expect(result).toBe(15);
        });

        test('should substitute multiple variables', () => {
            const result = engine.evaluate('${a} * ${b} + ${c}', { 
                a: 2, 
                b: 3, 
                c: 4 
            });
            expect(result).toBe(10); // 2 * 3 + 4 = 10
        });

        test('should handle variables in complex expressions', () => {
            const result = engine.evaluate('(${rpm} * ${ratio}) / 1000', {
                rpm: 3000,
                ratio: 3.73
            });
            expect(result).toBeCloseTo(11.19, 2);
        });
    });

    describe('Mathematical Functions', () => {
        test('should evaluate sqrt function', () => {
            const result = engine.evaluate('sqrt(16)');
            expect(result).toBe(4);
        });

        test('should evaluate pow function', () => {
            const result = engine.evaluate('pow(2, 3)');
            expect(result).toBe(8);
        });

        test('should evaluate trigonometric functions', () => {
            const result = engine.evaluate('sin(0)');
            expect(result).toBeCloseTo(0, 5);
            
            const result2 = engine.evaluate('cos(0)');
            expect(result2).toBeCloseTo(1, 5);
        });

        test('should evaluate abs function', () => {
            const result = engine.evaluate('abs(-5)');
            expect(result).toBe(5);
        });

        test('should evaluate min/max functions', () => {
            const result1 = engine.evaluate('min(3, 1, 4, 1, 5)');
            expect(result1).toBe(1);
            
            const result2 = engine.evaluate('max(3, 1, 4, 1, 5)');
            expect(result2).toBe(5);
        });

        test('should evaluate average function', () => {
            const result = engine.evaluate('avg(2, 4, 6)');
            expect(result).toBe(4);
        });
    });

    describe('Conditional Functions', () => {
        test('should evaluate if function with true condition', () => {
            const result = engine.evaluate('if(1, 10, 20)');
            expect(result).toBe(10);
        });

        test('should evaluate if function with false condition', () => {
            const result = engine.evaluate('if(0, 10, 20)');
            expect(result).toBe(20);
        });

        test('should evaluate if function with variable conditions', () => {
            const result1 = engine.evaluate('if(${x} > 5, ${x} * 2, ${x} + 10)', { x: 3 });
            expect(result1).toBe(13); // x <= 5, so x + 10 = 13

            const result2 = engine.evaluate('if(${x} > 5, ${x} * 2, ${x} + 10)', { x: 8 });
            expect(result2).toBe(16); // x > 5, so x * 2 = 16
        });
    });

    describe('Formula Validation', () => {
        test('should validate correct formula', () => {
            const result = engine.validate('${x} + ${y} * 2');
            expect(result.valid).toBe(true);
            expect(result.error).toBeUndefined();
        });

        test('should detect syntax errors', () => {
            const result = engine.validate('${x} + + ${y}'); // Double operator
            expect(result.valid).toBe(false);
            expect(result.error).toBeDefined();
        });

        test('should detect unmatched parentheses', () => {
            const result = engine.validate('(${x} + ${y}'); // Missing closing paren
            expect(result.valid).toBe(false);
            expect(result.error).toBeDefined();
        });
    });

    describe('Variable Extraction', () => {
        test('should extract variable names from formula', () => {
            const variables = engine.extractVariables('${rpm} * ${gear_ratio} + ${offset}');
            expect(variables).toEqual(expect.arrayContaining(['rpm', 'gear_ratio', 'offset']));
            expect(variables).toHaveLength(3);
        });

        test('should handle duplicate variables', () => {
            const variables = engine.extractVariables('${x} + ${y} - ${x}');
            expect(variables).toEqual(expect.arrayContaining(['x', 'y']));
            expect(variables).toHaveLength(2);
        });

        test('should return empty array for formulas without variables', () => {
            const variables = engine.extractVariables('2 + 3 * 4');
            expect(variables).toEqual([]);
        });
    });

    describe('Real-world Automotive Formulas', () => {
        test('should calculate fuel consumption from flow rate', () => {
            // Formula: flow_rate * 3600 / 1000 (convert L/h to L/100km approximation)  
            const result = engine.evaluate('${flow_rate} * 3.6', { flow_rate: 5.5 });
            expect(result).toBeCloseTo(19.8, 1);
        });

        test('should calculate engine efficiency', () => {
            // Simple efficiency formula: (power_output / fuel_energy) * 100
            const result = engine.evaluate('(${power} / (${fuel_flow} * 35)) * 100', {
                power: 150, // HP
                fuel_flow: 15 // L/h, assuming 35 MJ/L energy content
            });
            expect(result).toBeCloseTo(28.57, 1);
        });

        test('should calculate gear ratio from RPM and speed', () => {
            // gear_ratio = (rpm * tire_circumference) / (speed * final_drive)
            const result = engine.evaluate('(${rpm} * ${tire_circ}) / (${speed} * ${final_drive} * 60)', {
                rpm: 2000,
                tire_circ: 2.0, // meters
                speed: 100, // km/h
                final_drive: 3.73
            });
            expect(result).toBeCloseTo(1.79, 2);
        });

        test('should handle temperature conversion', () => {
            // Celsius to Fahrenheit: F = C * 9/5 + 32
            const result = engine.evaluate('${temp_c} * 9 / 5 + 32', { temp_c: 100 });
            expect(result).toBe(212);
            
            // Fahrenheit to Celsius: C = (F - 32) * 5/9
            const result2 = engine.evaluate('(${temp_f} - 32) * 5 / 9', { temp_f: 212 });
            expect(result2).toBeCloseTo(100, 5);
        });
    });

    describe('Error Handling', () => {
        test('should handle division by zero gracefully', () => {
            expect(() => {
                engine.evaluate('10 / 0');
            }).not.toThrow(); // Should return error object or handle gracefully
        });

        test('should handle missing variables', () => {
            expect(() => {
                engine.evaluate('${undefined_var} + 5', {});
            }).not.toThrow(); // Should handle missing variables gracefully
        });

        test('should handle invalid function names', () => {
            const result = engine.validate('invalid_function(5)');
            expect(result.valid).toBe(false);
        });
    });

    describe('Performance and Caching', () => {
        test('should support cache operations', () => {
            // Evaluate same formula multiple times
            const formula = '${x} * 2 + ${y}';
            const vars = { x: 5, y: 10 };
            
            const result1 = engine.evaluate(formula, vars);
            const result2 = engine.evaluate(formula, vars);
            
            expect(result1).toBe(result2);
            expect(result1).toBe(20);
        });

        test('should provide engine statistics', () => {
            const stats = engine.getStats();
            expect(stats).toHaveProperty('cacheSize');
            expect(stats).toHaveProperty('config');
            expect(typeof stats.cacheSize).toBe('number');
        });

        test('should clear cache', () => {
            engine.evaluate('${x} + 1', { x: 5 });
            engine.clearCache();
            const stats = engine.getStats();
            expect(stats.cacheSize).toBe(0);
        });
    });

    describe('Complex Nested Expressions', () => {
        test('should handle deeply nested parentheses', () => {
            const result = engine.evaluate('((2 + 3) * (4 + 5)) / (6 - 4)');
            expect(result).toBe(22.5); // ((5) * (9)) / (2) = 45 / 2 = 22.5
        });

        test('should handle nested functions', () => {
            const result = engine.evaluate('sqrt(pow(3, 2) + pow(4, 2))');
            expect(result).toBe(5); // sqrt(9 + 16) = sqrt(25) = 5
        });

        test('should handle mixed variables and functions', () => {
            const result = engine.evaluate('sqrt(pow(${a}, 2) + pow(${b}, 2))', {
                a: 3,
                b: 4
            });
            expect(result).toBe(5);
        });
    });
});