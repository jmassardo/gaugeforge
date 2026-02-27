# Pull Request Template

## Description
Briefly describe what this PR does and why it's needed.

## Changes Made
- [ ] List specific changes made
- [ ] Include any breaking changes
- [ ] Mention new dependencies added

## Testing
- [ ] Unit tests added/updated and passing
- [ ] Integration tests added/updated and passing
- [ ] Manual testing completed
- [ ] Cross-platform testing completed (if applicable)

## Code Quality Checklist
- [ ] Code follows established style guidelines
- [ ] ESLint passes without warnings (`npm run lint`)
- [ ] All tests pass (`npm run test`)
- [ ] Code coverage meets requirements (`npm run coverage:gate`)
- [ ] No debug statements or console.log in production code
- [ ] Documentation updated for API changes

## Hardware Impact Assessment (if applicable)
- [ ] Pin assignments validated and documented
- [ ] Memory usage impact assessed
- [ ] Arduino compatibility verified (Mega 2560/Nano)
- [ ] X27 stepper motor timing verified
- [ ] OBD-II protocol compliance maintained

## Security Review (if applicable)
- [ ] Input validation implemented
- [ ] No hardcoded credentials or secrets
- [ ] File operations properly restricted
- [ ] Error messages don't expose sensitive information

## Performance Impact
- [ ] Performance impact assessed
- [ ] Memory usage impact documented
- [ ] No performance regressions introduced
- [ ] Load testing completed (if applicable)

## Documentation
- [ ] Code comments added for complex logic
- [ ] API documentation updated
- [ ] User documentation updated (if needed)
- [ ] CHANGELOG.md updated

## Screenshots (for UI changes)
<!-- Add screenshots showing before/after if this PR affects the UI -->

## Breaking Changes
<!-- List any breaking changes and migration steps needed -->

## Related Issues
Fixes #(issue number)
Closes #(issue number)
Related to #(issue number)

## Reviewer Notes
<!-- Add any specific areas you'd like reviewers to focus on -->

---

## Review Checklist (for reviewers)

### Functionality Review
- [ ] Code solves the stated problem correctly
- [ ] Edge cases are handled appropriately  
- [ ] Error conditions are managed gracefully
- [ ] Logic is sound and efficient

### Code Quality Review
- [ ] Code is readable and well-structured
- [ ] Functions are appropriately sized
- [ ] Variable and function names are descriptive
- [ ] Code follows DRY principles
- [ ] No unnecessary complexity

### Testing Review
- [ ] Tests adequately cover new functionality
- [ ] Tests include error and edge cases
- [ ] Test names clearly describe what is being tested
- [ ] Mocks and stubs are used appropriately

### Security Review
- [ ] Input validation is comprehensive
- [ ] No security vulnerabilities introduced
- [ ] Authentication/authorization handled correctly
- [ ] Sensitive data is properly protected

### Architecture Review
- [ ] Changes align with established patterns
- [ ] Dependencies are justified and minimal
- [ ] Interfaces are well-designed
- [ ] Separation of concerns is maintained

### Hardware/Arduino Review (if applicable)
- [ ] Memory usage is within constraints
- [ ] Timing requirements are met
- [ ] Pin usage doesn't create conflicts
- [ ] Hardware limitations considered