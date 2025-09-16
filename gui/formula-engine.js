/**
 * GaugeForge Formula Engine
 * Phase 2.1 - Calculated/Virtual PID System
 * 
 * Core formula engine for parsing, validating, and evaluating mathematical expressions
 * with support for variables, functions, and automotive-specific calculations.
 */

const {
  MATH_OPERATIONS,
  MATH_FUNCTIONS,
  FORMULA_ENGINE_CONFIG
} = require('./calculated-pid-architecture');

// ============================================================================
// EXPRESSION TOKENIZER
// ============================================================================

class ExpressionTokenizer {
  constructor() {
    // Token types
    this.TOKEN_TYPES = {
      NUMBER: 'NUMBER',
      VARIABLE: 'VARIABLE',
      FUNCTION: 'FUNCTION',
      OPERATOR: 'OPERATOR',
      LEFT_PAREN: 'LEFT_PAREN',
      RIGHT_PAREN: 'RIGHT_PAREN',
      COMMA: 'COMMA',
      EOF: 'EOF'
    };
  }

  /**
   * Tokenize mathematical expression
   */
  tokenize(expression) {
    const tokens = [];
    let position = 0;
    
    // Clean and validate expression
    const cleanExpression = this.cleanExpression(expression);
    
    while (position < cleanExpression.length) {
      // Skip whitespace
      if (this.isWhitespace(cleanExpression[position])) {
        position++;
        continue;
      }
      
      // Parse number
      if (this.isDigit(cleanExpression[position]) || cleanExpression[position] === '.') {
        const numberResult = this.parseNumber(cleanExpression, position);
        tokens.push({
          type: this.TOKEN_TYPES.NUMBER,
          value: numberResult.value,
          position: position
        });
        position = numberResult.nextPosition;
        continue;
      }
      
      // Parse variable (${variable_name})
      if (cleanExpression.substring(position, position + 2) === '${') {
        const variableResult = this.parseVariable(cleanExpression, position);
        tokens.push({
          type: this.TOKEN_TYPES.VARIABLE,
          value: variableResult.value,
          position: position
        });
        position = variableResult.nextPosition;
        continue;
      }
      
      // Parse function or identifier
      if (this.isAlpha(cleanExpression[position])) {
        const identifierResult = this.parseIdentifier(cleanExpression, position);
        
        // Check if it's a function
        const nextNonWhitespace = this.findNextNonWhitespace(cleanExpression, identifierResult.nextPosition);
        if (nextNonWhitespace && cleanExpression[nextNonWhitespace] === '(') {
          tokens.push({
            type: this.TOKEN_TYPES.FUNCTION,
            value: identifierResult.value,
            position: position
          });
        } else {
          // Treat as variable without ${} syntax (deprecated but supported)
          tokens.push({
            type: this.TOKEN_TYPES.VARIABLE,
            value: identifierResult.value,
            position: position
          });
        }
        position = identifierResult.nextPosition;
        continue;
      }
      
      // Parse operators
      const operatorResult = this.parseOperator(cleanExpression, position);
      if (operatorResult) {
        tokens.push({
          type: this.TOKEN_TYPES.OPERATOR,
          value: operatorResult.value,
          position: position
        });
        position = operatorResult.nextPosition;
        continue;
      }
      
      // Parse punctuation
      const char = cleanExpression[position];
      if (char === '(') {
        tokens.push({ type: this.TOKEN_TYPES.LEFT_PAREN, value: '(', position });
        position++;
        continue;
      }
      
      if (char === ')') {
        tokens.push({ type: this.TOKEN_TYPES.RIGHT_PAREN, value: ')', position });
        position++;
        continue;
      }
      
      if (char === ',') {
        tokens.push({ type: this.TOKEN_TYPES.COMMA, value: ',', position });
        position++;
        continue;
      }
      
      // Unknown character
      throw new Error(`Unexpected character '${char}' at position ${position}`);
    }
    
    // Add EOF token
    tokens.push({ type: this.TOKEN_TYPES.EOF, value: null, position });
    
    return tokens;
  }

  /**
   * Clean and validate expression
   */
  cleanExpression(expression) {
    if (!expression || typeof expression !== 'string') {
      throw new Error('Expression must be a non-empty string');
    }
    
    if (expression.length > FORMULA_ENGINE_CONFIG.parser.maxExpressionLength) {
      throw new Error(`Expression too long (max ${FORMULA_ENGINE_CONFIG.parser.maxExpressionLength} characters)`);
    }
    
    if (!FORMULA_ENGINE_CONFIG.parser.allowedCharacters.test(expression)) {
      throw new Error('Expression contains invalid characters');
    }
    
    return expression.trim();
  }

  /**
   * Parse number from expression
   */
  parseNumber(expression, startPos) {
    let position = startPos;
    let numberStr = '';
    let hasDecimal = false;
    
    while (position < expression.length) {
      const char = expression[position];
      
      if (this.isDigit(char)) {
        numberStr += char;
      } else if (char === '.' && !hasDecimal) {
        hasDecimal = true;
        numberStr += char;
      } else {
        break;
      }
      position++;
    }
    
    if (numberStr === '.' || numberStr === '') {
      throw new Error(`Invalid number at position ${startPos}`);
    }
    
    return {
      value: parseFloat(numberStr),
      nextPosition: position
    };
  }

  /**
   * Parse variable from expression (${variable_name})
   */
  parseVariable(expression, startPos) {
    let position = startPos + 2; // Skip ${
    let variableName = '';
    
    while (position < expression.length && expression[position] !== '}') {
      const char = expression[position];
      if (this.isAlphaNumeric(char) || char === '_') {
        variableName += char;
      } else {
        throw new Error(`Invalid variable name character '${char}' at position ${position}`);
      }
      position++;
    }
    
    if (position >= expression.length || expression[position] !== '}') {
      throw new Error(`Unterminated variable at position ${startPos}`);
    }
    
    if (variableName === '') {
      throw new Error(`Empty variable name at position ${startPos}`);
    }
    
    return {
      value: variableName,
      nextPosition: position + 1 // Skip }
    };
  }

  /**
   * Parse identifier (function name or old-style variable)
   */
  parseIdentifier(expression, startPos) {
    let position = startPos;
    let identifier = '';
    
    while (position < expression.length) {
      const char = expression[position];
      if (this.isAlphaNumeric(char) || char === '_') {
        identifier += char;
      } else {
        break;
      }
      position++;
    }
    
    return {
      value: identifier,
      nextPosition: position
    };
  }

  /**
   * Parse operator from expression
   */
  parseOperator(expression, startPos) {
    // Check two-character operators first
    const twoChar = expression.substring(startPos, startPos + 2);
    const twoCharOps = ['==', '!=', '>=', '<=', '&&', '||', '**'];
    
    if (twoCharOps.includes(twoChar)) {
      return {
        value: twoChar,
        nextPosition: startPos + 2
      };
    }
    
    // Check single-character operators
    const oneChar = expression[startPos];
    const oneCharOps = ['+', '-', '*', '/', '%', '<', '>', '!'];
    
    if (oneCharOps.includes(oneChar)) {
      return {
        value: oneChar,
        nextPosition: startPos + 1
      };
    }
    
    return null;
  }

  /**
   * Find next non-whitespace character
   */
  findNextNonWhitespace(expression, startPos) {
    for (let i = startPos; i < expression.length; i++) {
      if (!this.isWhitespace(expression[i])) {
        return i;
      }
    }
    return null;
  }

  // Character type checking utilities
  isWhitespace(char) { return /\s/.test(char); }
  isDigit(char) { return /\d/.test(char); }
  isAlpha(char) { return /[a-zA-Z]/.test(char); }
  isAlphaNumeric(char) { return /[a-zA-Z0-9]/.test(char); }
}

// ============================================================================
// EXPRESSION PARSER (Shunting Yard Algorithm)
// ============================================================================

class ExpressionParser {
  constructor() {
    this.tokenizer = new ExpressionTokenizer();
  }

  /**
   * Parse expression into Abstract Syntax Tree (AST)
   */
  parse(expression) {
    const tokens = this.tokenizer.tokenize(expression);
    return this.parseTokens(tokens);
  }

  /**
   * Parse tokens using recursive descent parser
   */
  parseTokens(tokens) {
    this.tokens = tokens;
    this.position = 0;
    this.currentToken = tokens[0];
    
    const ast = this.parseExpression();
    
    if (this.currentToken.type !== this.tokenizer.TOKEN_TYPES.EOF) {
      throw new Error(`Unexpected token '${this.currentToken.value}' at position ${this.currentToken.position}`);
    }
    
    return ast;
  }

  /**
   * Parse expression with operator precedence
   */
  parseExpression(minPrecedence = -3) {
    let left = this.parsePrimary();
    
    while (this.isOperator() && this.getOperatorPrecedence() >= minPrecedence) {
      const operator = this.currentToken.value;
      const precedence = this.getOperatorPrecedence();
      this.consumeToken();
      
      const right = this.parseExpression(precedence + 1);
      
      left = {
        type: 'BinaryExpression',
        operator: operator,
        left: left,
        right: right
      };
    }
    
    return left;
  }

  /**
   * Parse primary expressions (numbers, variables, functions, parentheses)
   */
  parsePrimary() {
    // Handle unary operators
    if (this.isUnaryOperator()) {
      const operator = this.currentToken.value;
      this.consumeToken();
      const operand = this.parsePrimary();
      
      return {
        type: 'UnaryExpression',
        operator: operator,
        operand: operand
      };
    }
    
    // Handle numbers
    if (this.currentToken.type === this.tokenizer.TOKEN_TYPES.NUMBER) {
      const value = this.currentToken.value;
      this.consumeToken();
      return {
        type: 'Literal',
        value: value
      };
    }
    
    // Handle variables
    if (this.currentToken.type === this.tokenizer.TOKEN_TYPES.VARIABLE) {
      const name = this.currentToken.value;
      this.consumeToken();
      return {
        type: 'Variable',
        name: name
      };
    }
    
    // Handle functions
    if (this.currentToken.type === this.tokenizer.TOKEN_TYPES.FUNCTION) {
      return this.parseFunction();
    }
    
    // Handle parentheses
    if (this.currentToken.type === this.tokenizer.TOKEN_TYPES.LEFT_PAREN) {
      this.consumeToken(); // consume (
      const expression = this.parseExpression();
      
      if (this.currentToken.type !== this.tokenizer.TOKEN_TYPES.RIGHT_PAREN) {
        throw new Error(`Expected ')' at position ${this.currentToken.position}`);
      }
      this.consumeToken(); // consume )
      
      return expression;
    }
    
    throw new Error(`Unexpected token '${this.currentToken.value}' at position ${this.currentToken.position}`);
  }

  /**
   * Parse function call
   */
  parseFunction() {
    const name = this.currentToken.value;
    this.consumeToken(); // consume function name
    
    if (this.currentToken.type !== this.tokenizer.TOKEN_TYPES.LEFT_PAREN) {
      throw new Error(`Expected '(' after function '${name}'`);
    }
    this.consumeToken(); // consume (
    
    const args = [];
    
    if (this.currentToken.type !== this.tokenizer.TOKEN_TYPES.RIGHT_PAREN) {
      do {
        args.push(this.parseExpression());
        
        if (this.currentToken.type === this.tokenizer.TOKEN_TYPES.COMMA) {
          this.consumeToken();
        } else if (this.currentToken.type !== this.tokenizer.TOKEN_TYPES.RIGHT_PAREN) {
          throw new Error(`Expected ',' or ')' in function call`);
        }
      } while (this.currentToken.type === this.tokenizer.TOKEN_TYPES.COMMA);
    }
    
    if (this.currentToken.type !== this.tokenizer.TOKEN_TYPES.RIGHT_PAREN) {
      throw new Error(`Expected ')' after function arguments`);
    }
    this.consumeToken(); // consume )
    
    return {
      type: 'FunctionCall',
      name: name,
      arguments: args
    };
  }

  /**
   * Move to next token
   */
  consumeToken() {
    this.position++;
    if (this.position < this.tokens.length) {
      this.currentToken = this.tokens[this.position];
    }
  }

  /**
   * Check if current token is an operator
   */
  isOperator() {
    return this.currentToken.type === this.tokenizer.TOKEN_TYPES.OPERATOR;
  }

  /**
   * Check if current token is a unary operator
   */
  isUnaryOperator() {
    return this.currentToken.type === this.tokenizer.TOKEN_TYPES.OPERATOR &&
           (this.currentToken.value === '-' || this.currentToken.value === '!');
  }

  /**
   * Get operator precedence
   */
  getOperatorPrecedence() {
    const operator = this.currentToken.value;
    
    // Find matching operation
    for (const [key, op] of Object.entries(MATH_OPERATIONS)) {
      if (op.symbol === operator) {
        return op.precedence;
      }
    }
    
    return -1; // Unknown operator
  }
}

// ============================================================================
// EXPRESSION EVALUATOR
// ============================================================================

class ExpressionEvaluator {
  constructor() {
    this.parser = new ExpressionParser();
    this.executionStart = null;
    this.recursionDepth = 0;
    this.resultCache = new Map();
  }

  /**
   * Evaluate mathematical expression with given variables
   */
  evaluate(expression, variables = {}) {
    try {
      this.executionStart = Date.now();
      this.recursionDepth = 0;
      
      // Check cache if enabled
      const cacheKey = this.getCacheKey(expression, variables);
      if (FORMULA_ENGINE_CONFIG.evaluator.cacheResults && this.resultCache.has(cacheKey)) {
        const cached = this.resultCache.get(cacheKey);
        if (Date.now() - cached.timestamp < FORMULA_ENGINE_CONFIG.evaluator.cacheTTL) {
          return cached.result;
        }
      }
      
      // Parse expression
      const ast = this.parser.parse(expression);
      
      // Evaluate AST
      const result = this.evaluateNode(ast, variables);
      
      // Validate result
      const validatedResult = this.validateResult(result);
      
      // Cache result
      if (FORMULA_ENGINE_CONFIG.evaluator.cacheResults) {
        this.resultCache.set(cacheKey, {
          result: validatedResult,
          timestamp: Date.now()
        });
      }
      
      return validatedResult;
      
    } catch (error) {
      return this.handleError(error, expression, variables);
    }
  }

  /**
   * Evaluate AST node recursively
   */
  evaluateNode(node, variables) {
    // Check execution time limit
    if (Date.now() - this.executionStart > FORMULA_ENGINE_CONFIG.evaluator.maxExecutionTime) {
      throw new Error('Expression evaluation timeout');
    }
    
    // Check recursion depth
    this.recursionDepth++;
    if (this.recursionDepth > FORMULA_ENGINE_CONFIG.evaluator.maxRecursionDepth) {
      throw new Error('Maximum recursion depth exceeded');
    }
    
    let result;
    
    switch (node.type) {
      case 'Literal':
        result = node.value;
        break;
        
      case 'Variable':
        result = this.getVariableValue(node.name, variables);
        break;
        
      case 'BinaryExpression':
        result = this.evaluateBinaryExpression(node, variables);
        break;
        
      case 'UnaryExpression':
        result = this.evaluateUnaryExpression(node, variables);
        break;
        
      case 'FunctionCall':
        result = this.evaluateFunctionCall(node, variables);
        break;
        
      default:
        throw new Error(`Unknown AST node type: ${node.type}`);
    }
    
    this.recursionDepth--;
    return result;
  }

  /**
   * Get variable value with validation
   */
  getVariableValue(name, variables) {
    if (!(name in variables)) {
      throw new Error(`Undefined variable: ${name}`);
    }
    
    const value = variables[name];
    
    if (typeof value !== 'number' || !isFinite(value)) {
      throw new Error(`Variable '${name}' has invalid value: ${value}`);
    }
    
    return value;
  }

  /**
   * Evaluate binary expression (two operands)
   */
  evaluateBinaryExpression(node, variables) {
    const left = this.evaluateNode(node.left, variables);
    const right = this.evaluateNode(node.right, variables);
    const operator = node.operator;
    
    switch (operator) {
      case '+': return left + right;
      case '-': return left - right;
      case '*': return left * right;
      case '/': 
        if (FORMULA_ENGINE_CONFIG.validator.checkDivisionByZero && right === 0) {
          throw new Error('Division by zero');
        }
        return left / right;
      case '%': return left % right;
      case '**': return Math.pow(left, right);
      case '==': return left === right ? 1 : 0;
      case '!=': return left !== right ? 1 : 0;
      case '>': return left > right ? 1 : 0;
      case '>=': return left >= right ? 1 : 0;
      case '<': return left < right ? 1 : 0;
      case '<=': return left <= right ? 1 : 0;
      case '&&': return (left && right) ? 1 : 0;
      case '||': return (left || right) ? 1 : 0;
      default:
        throw new Error(`Unknown binary operator: ${operator}`);
    }
  }

  /**
   * Evaluate unary expression (one operand)
   */
  evaluateUnaryExpression(node, variables) {
    const operand = this.evaluateNode(node.operand, variables);
    const operator = node.operator;
    
    switch (operator) {
      case '-': return -operand;
      case '!': return operand ? 0 : 1;
      default:
        throw new Error(`Unknown unary operator: ${operator}`);
    }
  }

  /**
   * Evaluate function call
   */
  evaluateFunctionCall(node, variables) {
    const funcName = node.name.toLowerCase();
    const args = node.arguments.map(arg => this.evaluateNode(arg, variables));
    
    // Check if function exists
    const funcDef = Object.values(MATH_FUNCTIONS).find(f => f.name === funcName);
    if (!funcDef) {
      throw new Error(`Unknown function: ${funcName}`);
    }
    
    // Check argument count (unless variadic)
    if (funcDef.params !== -1 && args.length !== funcDef.params) {
      throw new Error(`Function '${funcName}' expects ${funcDef.params} arguments, got ${args.length}`);
    }
    
    // Execute function
    switch (funcName) {
      // Basic math functions
      case 'abs': return Math.abs(args[0]);
      case 'round': return Math.round(args[0]);
      case 'floor': return Math.floor(args[0]);
      case 'ceil': return Math.ceil(args[0]);
      case 'sqrt': 
        if (FORMULA_ENGINE_CONFIG.validator.checkDomainErrors && args[0] < 0) {
          throw new Error('Square root of negative number');
        }
        return Math.sqrt(args[0]);
      case 'pow': return Math.pow(args[0], args[1]);
      case 'log': 
        if (FORMULA_ENGINE_CONFIG.validator.checkDomainErrors && args[0] <= 0) {
          throw new Error('Logarithm of non-positive number');
        }
        return Math.log(args[0]);
      case 'log10': 
        if (FORMULA_ENGINE_CONFIG.validator.checkDomainErrors && args[0] <= 0) {
          throw new Error('Logarithm of non-positive number');
        }
        return Math.log10(args[0]);
      
      // Trigonometric functions
      case 'sin': return Math.sin(args[0]);
      case 'cos': return Math.cos(args[0]);
      case 'tan': return Math.tan(args[0]);
      
      // Statistical functions
      case 'min': return Math.min(...args);
      case 'max': return Math.max(...args);
      case 'avg': return args.reduce((sum, val) => sum + val, 0) / args.length;
      
      // Conditional function
      case 'if': return args[0] ? args[1] : args[2];
      
      default:
        throw new Error(`Function '${funcName}' not implemented`);
    }
  }

  /**
   * Validate calculation result
   */
  validateResult(result) {
    if (typeof result !== 'number') {
      throw new Error('Result is not a number');
    }
    
    if (!isFinite(result)) {
      throw new Error('Result is not finite (infinity or NaN)');
    }
    
    const config = FORMULA_ENGINE_CONFIG.validator;
    
    if (config.checkRangeOverflow) {
      if (result > config.maxResultValue) {
        throw new Error(`Result exceeds maximum value (${config.maxResultValue})`);
      }
      if (result < config.minResultValue) {
        throw new Error(`Result below minimum value (${config.minResultValue})`);
      }
    }
    
    return result;
  }

  /**
   * Handle evaluation errors
   */
  handleError(error, expression, variables) {
    if (FORMULA_ENGINE_CONFIG.errorHandling.logErrors) {
      console.error(`Formula evaluation error in '${expression}':`, error.message, variables);
    }
    
    if (FORMULA_ENGINE_CONFIG.errorHandling.throwOnError) {
      throw error;
    }
    
    return {
      success: false,
      error: error.message,
      expression: expression,
      variables: variables,
      defaultValue: FORMULA_ENGINE_CONFIG.errorHandling.defaultErrorValue
    };
  }

  /**
   * Generate cache key for expression and variables
   */
  getCacheKey(expression, variables) {
    const varKeys = Object.keys(variables).sort().join(',');
    const varValues = Object.keys(variables).sort().map(k => variables[k]).join(',');
    return `${expression}|${varKeys}|${varValues}`;
  }

  /**
   * Clear result cache
   */
  clearCache() {
    this.resultCache.clear();
  }
}

// ============================================================================
// MAIN FORMULA ENGINE CLASS
// ============================================================================

class FormulaEngine {
  constructor() {
    this.evaluator = new ExpressionEvaluator();
  }

  /**
   * Evaluate formula with variables
   */
  evaluate(formula, variables = {}) {
    return this.evaluator.evaluate(formula, variables);
  }

  /**
   * Validate formula syntax
   */
  validate(formula) {
    try {
      const parser = new ExpressionParser();
      parser.parse(formula);
      return { valid: true };
    } catch (error) {
      return { valid: false, error: error.message };
    }
  }

  /**
   * Extract variable names from formula
   */
  extractVariables(formula) {
    const variables = new Set();
    const matches = formula.match(FORMULA_ENGINE_CONFIG.parser.variablePattern);
    
    if (matches) {
      matches.forEach(match => {
        const varName = match.substring(2, match.length - 1); // Remove ${ and }
        variables.add(varName);
      });
    }
    
    return Array.from(variables);
  }

  /**
   * Clear evaluation cache
   */
  clearCache() {
    this.evaluator.clearCache();
  }

  /**
   * Get engine statistics
   */
  getStats() {
    return {
      cacheSize: this.evaluator.resultCache.size,
      config: FORMULA_ENGINE_CONFIG
    };
  }
}

module.exports = FormulaEngine;