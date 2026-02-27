# Code Review Guidelines

## Overview
Code reviews are essential for maintaining code quality, sharing knowledge, and preventing issues before they reach production. This document outlines the standards and processes for conducting effective code reviews in the GaugeForge project.

## Review Priorities

### 1. Correctness (Highest Priority)
- **Functionality**: Does the code do what it's supposed to do?
- **Logic**: Are there any logical errors or edge cases missed?
- **Requirements**: Does the implementation match the requirements?

### 2. Security
- **Input Validation**: Are all inputs properly validated?
- **Authentication**: Is access control implemented correctly?
- **Data Protection**: Is sensitive data handled securely?
- **Vulnerabilities**: Are there any obvious security holes?

### 3. Performance
- **Efficiency**: Could this code be more efficient?
- **Memory Usage**: Especially critical for Arduino code
- **Scalability**: Will this perform well under load?
- **Resource Management**: Are resources properly cleaned up?

### 4. Maintainability
- **Readability**: Is the code easy to understand?
- **Structure**: Is the code well-organized?
- **Documentation**: Is complex logic properly explained?
- **Consistency**: Does it follow established patterns?

### 5. Testing
- **Coverage**: Are there adequate tests?
- **Quality**: Do tests actually validate the functionality?
- **Edge Cases**: Are error conditions and boundaries tested?

## Review Process

### For Authors (Code Submitters)

#### Before Submitting
1. **Self-Review**: Review your own code first
2. **Run Quality Gates**: Ensure lint, tests, and builds pass
3. **Test Manually**: Verify the changes work as expected
4. **Update Documentation**: Include necessary documentation updates

#### When Submitting
1. **Clear Description**: Explain what and why, not just how
2. **Small Changes**: Keep PRs focused and reasonably sized
3. **Context**: Link to relevant issues or discussions
4. **Highlight Areas**: Call out complex or risky sections

#### During Review
1. **Respond Promptly**: Address feedback in a timely manner
2. **Ask Questions**: Clarify feedback if unclear
3. **Be Open**: Accept constructive criticism gracefully
4. **Explain Decisions**: Justify design choices when questioned

### For Reviewers

#### Review Timeline
- **Initial Response**: Within 1 business day
- **Complete Review**: Within 2 business days
- **Re-review**: Within 1 business day after changes

#### Review Approach
1. **Understand First**: Make sure you understand the goal
2. **Check Tests**: Review tests before implementation
3. **Focus on Impact**: Prioritize high-impact issues
4. **Be Constructive**: Offer solutions, not just criticism

#### Giving Feedback

##### Constructive Comments
```
✅ Good:
"Consider using a Map here instead of an object for better performance 
with frequent lookups. This could be significant given the PID database size."

❌ Avoid:
"This is slow."
```

##### Specific Suggestions
```
✅ Good:
"This validation could be extracted to a utility function since it's 
used in three places:

function validatePinRange(pin) {
  return Number.isInteger(pin) && pin >= 2 && pin <= 53;
}"

❌ Avoid:
"Extract this to a function."
```

##### Ask Questions
```
✅ Good:
"What happens if the OBD connection drops during this operation? 
Should we add error handling here?"

❌ Avoid:
"This will break."
```

## Review Categories

### 🔴 Must Fix (Blocking)
Issues that must be resolved before merging:
- Security vulnerabilities
- Functional bugs
- Breaking changes without migration path
- Significant performance regressions
- Missing critical tests

### 🟡 Should Fix (Strong Suggestion)
Issues that should be addressed but don't block merge:
- Code style inconsistencies
- Minor performance improvements
- Missing edge case tests
- Documentation gaps
- Refactoring opportunities

### 🟢 Consider (Optional)
Suggestions for future consideration:
- Alternative approaches
- Optimization opportunities
- Nice-to-have improvements
- Learning opportunities

## GaugeForge-Specific Review Focus

### Arduino Code Reviews
- **Memory Management**: Check for efficient use of SRAM/Flash
- **Timing Critical**: Verify stepper motor timing requirements
- **Pin Conflicts**: Ensure no hardware conflicts
- **Power Consumption**: Consider impact on vehicle electrical system

```cpp
// ❌ Review Flag: Potential memory issue
String dynamicMessage = "Error: " + String(errorCode);

// ✅ Better: Static memory usage
char errorBuffer[32];
snprintf(errorBuffer, sizeof(errorBuffer), "Error: %d", errorCode);
```

### GUI Code Reviews
- **Security**: Electron security best practices
- **User Experience**: Intuitive interface design
- **Cross-platform**: Works on Windows/Mac/Linux
- **Performance**: Responsive UI with large datasets

```javascript
// ❌ Review Flag: Blocking UI thread
const processLargeDataset = (data) => {
  return data.map(item => heavyProcessing(item)); // Could freeze UI
};

// ✅ Better: Non-blocking processing
const processLargeDataset = async (data) => {
  const results = [];
  for (const item of data) {
    results.push(await heavyProcessing(item));
    await new Promise(resolve => setTimeout(resolve, 0)); // Yield to UI
  }
  return results;
};
```

### Configuration Management Reviews
- **Validation**: Comprehensive input validation
- **Backward Compatibility**: Handle older config formats
- **Error Recovery**: Graceful handling of corrupt configs
- **Documentation**: Schema and examples up to date

### OBD-II Integration Reviews
- **Protocol Compliance**: Follows OBD-II standards
- **Error Handling**: Manages connection failures gracefully
- **Performance**: Efficient polling strategies
- **Compatibility**: Works with target vehicle models

## Common Review Patterns

### Red Flags to Watch For

#### Code Smells
```javascript
// Long parameter lists
function configureGauge(pin1, pin2, pin3, pin4, minVal, maxVal, pid, scale, offset, label) {
  // Consider using a configuration object instead
}

// Deeply nested code
if (condition1) {
  if (condition2) {
    if (condition3) {
      // Consider extracting functions or early returns
    }
  }
}

// Magic numbers
const steps = value * 315; // What is 315? Should be X27_MAX_ANGLE
```

#### Security Issues
```javascript
// Unsanitized input
app.get('/config/:filename', (req, res) => {
  res.sendFile(req.params.filename); // Directory traversal vulnerability
});

// Hardcoded credentials
const obdConfig = {
  password: 'admin123' // Should use environment variables
};
```

#### Performance Issues
```javascript
// O(n²) complexity
pins.forEach(pin => {
  if (usedPins.includes(pin)) { // Linear search in loop
    // Use Set for O(1) lookup instead
  }
});

// Memory leaks
setInterval(() => {
  // No cleanup mechanism
}, 1000);
```

### Positive Patterns to Reinforce

#### Good Error Handling
```javascript
async function loadPIDDatabase() {
  try {
    const data = await fs.readFile('pids.yaml', 'utf8');
    return yaml.parse(data);
  } catch (error) {
    logger.error('Failed to load PID database', { error });
    throw new DatabaseError('PID database unavailable', { cause: error });
  }
}
```

#### Clear Testing
```javascript
describe('PinValidator', () => {
  it('should reject pins already in use', () => {
    const usedPins = [2, 3, 4, 5];
    const validator = new PinValidator(usedPins);
    
    expect(() => validator.validate(3))
      .toThrow('Pin 3 is already assigned to another gauge');
  });
});
```

#### Good Documentation
```javascript
/**
 * Calculates stepper motor steps for gauge position
 * 
 * X27 motors have 940 steps per full revolution, but gauges
 * typically use only 315° of that range for better readability.
 * 
 * @param {number} value - Gauge value (0-100%)
 * @param {number} minAngle - Starting angle in degrees (default: 0)
 * @param {number} maxAngle - Ending angle in degrees (default: 315)
 * @returns {number} Motor steps (0-832 for 315° range)
 */
function calculateSteps(value, minAngle = 0, maxAngle = 315) {
  // Implementation...
}
```

## Conflict Resolution

### When Reviewers Disagree
1. **Discuss**: Try to understand different perspectives
2. **Research**: Look for established best practices
3. **Escalate**: Bring in technical lead if needed
4. **Document**: Record the decision for future reference

### When Author Disagrees with Feedback
1. **Explain Rationale**: Share your reasoning clearly
2. **Ask Questions**: Understand the reviewer's concerns
3. **Seek Alternatives**: Explore compromise solutions
4. **Escalate if Needed**: Get additional opinions

### Escalation Path
1. **Team Discussion**: Bring to team meeting
2. **Technical Lead**: Final decision on technical matters
3. **Architecture Review**: For significant design decisions

## Review Tools and Automation

### GitHub Integration
- Use GitHub's review features for organized feedback
- Require reviews before merging to main branch
- Use status checks to enforce quality gates

### Automated Checks
```bash
# These run automatically on PR creation
npm run lint        # Style and error checking
npm run test        # Automated test suite
npm run build       # Verify build succeeds
npm run security    # Security vulnerability scan
```

### Code Analysis Tools
- **ESLint**: JavaScript code quality
- **SonarQube**: Code smell detection
- **CodeClimate**: Maintainability analysis
- **Snyk**: Security vulnerability scanning

## Learning and Improvement

### Knowledge Sharing
- **Weekly Review Sessions**: Discuss interesting PRs as a team
- **Pattern Library**: Document common solutions
- **Best Practice Updates**: Evolve guidelines based on experience
- **Cross-Training**: Rotate reviewers to spread knowledge

### Metrics and Feedback
- Track review turnaround times
- Monitor defect rates post-review
- Gather feedback on review process effectiveness
- Identify areas for improvement

### Reviewer Development
- **New Reviewers**: Pair with experienced reviewers initially
- **Specialized Reviews**: Develop expertise in specific areas
- **External Learning**: Attend conferences, read industry best practices
- **Internal Training**: Share knowledge within the team

Remember: Code reviews are about making the code and the team better, not about finding fault. Focus on constructive feedback that helps everyone learn and improve.