#!/bin/bash
#
# GaugeForge Security Update Script
# Automated security maintenance and updates
#
# Usage: ./scripts/security-update.sh [--dry-run] [--force]
#

set -e

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
GUI_DIR="$PROJECT_ROOT/gui"
LOG_FILE="$PROJECT_ROOT/logs/security-update.log"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Options
DRY_RUN=false
FORCE=false

# Parse command line arguments
while [[ $# -gt 0 ]]; do
  case $1 in
    --dry-run)
      DRY_RUN=true
      shift
      ;;
    --force)
      FORCE=true
      shift
      ;;
    -h|--help)
      echo "Usage: $0 [--dry-run] [--force]"
      echo ""
      echo "Options:"
      echo "  --dry-run    Show what would be done without making changes"
      echo "  --force      Force updates even if tests fail"
      echo "  -h, --help   Show this help message"
      exit 0
      ;;
    *)
      echo "Unknown option $1"
      exit 1
      ;;
  esac
done

# Logging function
log() {
  local level=$1
  shift
  local message="$*"
  local timestamp=$(date '+%Y-%m-%d %H:%M:%S')
  
  # Create logs directory if it doesn't exist
  mkdir -p "$(dirname "$LOG_FILE")"
  
  # Color output for terminal
  case $level in
    ERROR)
      echo -e "${RED}[ERROR]${NC} $message" >&2
      ;;
    WARN)
      echo -e "${YELLOW}[WARN]${NC} $message"
      ;;
    INFO)
      echo -e "${BLUE}[INFO]${NC} $message"
      ;;
    SUCCESS)
      echo -e "${GREEN}[SUCCESS]${NC} $message"
      ;;
  esac
  
  # Log to file
  echo "[$timestamp] [$level] $message" >> "$LOG_FILE"
}

# Check prerequisites
check_prerequisites() {
  log INFO "Checking prerequisites..."
  
  # Check if we're in the right directory
  if [[ ! -f "$GUI_DIR/package.json" ]]; then
    log ERROR "GUI package.json not found. Are you running from the project root?"
    exit 1
  fi
  
  # Check if npm is available
  if ! command -v npm &> /dev/null; then
    log ERROR "npm is not installed or not in PATH"
    exit 1
  fi
  
  # Check if git is available
  if ! command -v git &> /dev/null; then
    log ERROR "git is not installed or not in PATH"
    exit 1
  fi
  
  # Check if jq is available
  if ! command -v jq &> /dev/null; then
    log WARN "jq is not installed. Some features may not work properly."
  fi
  
  log SUCCESS "Prerequisites check passed"
}

# Backup current state
backup_state() {
  log INFO "Creating backup of current state..."
  
  local backup_dir="$PROJECT_ROOT/.security-backup-$(date +%Y%m%d-%H%M%S)"
  
  if [[ "$DRY_RUN" == "true" ]]; then
    log INFO "DRY RUN: Would create backup at $backup_dir"
    return 0
  fi
  
  mkdir -p "$backup_dir"
  cp "$GUI_DIR/package.json" "$backup_dir/"
  cp "$GUI_DIR/package-lock.json" "$backup_dir/" 2>/dev/null || true
  
  log SUCCESS "Backup created at $backup_dir"
}

# Run security audit
run_security_audit() {
  log INFO "Running security audit..."
  
  cd "$GUI_DIR"
  
  # Run npm audit
  log INFO "Running npm audit..."
  if [[ "$DRY_RUN" == "true" ]]; then
    log INFO "DRY RUN: Would run npm audit"
  else
    npm audit --json > audit-results.json 2>/dev/null || true
    npm audit || true
  fi
  
  # Check for high/critical vulnerabilities
  if [[ "$DRY_RUN" == "false" ]] && [[ -f "audit-results.json" ]]; then
    if command -v jq &> /dev/null; then
      local critical_count=$(jq '.metadata.vulnerabilities.critical // 0' audit-results.json)
      local high_count=$(jq '.metadata.vulnerabilities.high // 0' audit-results.json)
      
      if [[ $critical_count -gt 0 ]] || [[ $high_count -gt 0 ]]; then
        log WARN "Found $critical_count critical and $high_count high severity vulnerabilities"
        return 1
      else
        log SUCCESS "No high or critical vulnerabilities found"
      fi
    fi
  fi
  
  return 0
}

# Update dependencies
update_dependencies() {
  log INFO "Updating dependencies..."
  
  cd "$GUI_DIR"
  
  if [[ "$DRY_RUN" == "true" ]]; then
    log INFO "DRY RUN: Would update dependencies"
    npm outdated || true
    return 0
  fi
  
  # Update dependencies
  log INFO "Updating all dependencies..."
  npm update
  
  # Check for major version updates
  log INFO "Checking for outdated packages..."
  npm outdated --json > outdated.json 2>/dev/null || true
  
  if command -v jq &> /dev/null && [[ -f "outdated.json" ]]; then
    local outdated_count=$(jq 'keys | length' outdated.json)
    if [[ $outdated_count -gt 0 ]]; then
      log WARN "Found $outdated_count packages that can be updated to newer major versions"
      log INFO "Run 'npm outdated' to see details"
    fi
  fi
  
  log SUCCESS "Dependencies updated"
}

# Fix vulnerabilities
fix_vulnerabilities() {
  log INFO "Fixing vulnerabilities..."
  
  cd "$GUI_DIR"
  
  if [[ "$DRY_RUN" == "true" ]]; then
    log INFO "DRY RUN: Would run npm audit fix"
    return 0
  fi
  
  # Try automatic fix first
  log INFO "Attempting automatic vulnerability fixes..."
  npm audit fix
  
  # Check if there are still vulnerabilities that need force fixing
  npm audit --json > audit-results-post-fix.json 2>/dev/null || true
  
  if command -v jq &> /dev/null && [[ -f "audit-results-post-fix.json" ]]; then
    local remaining_vulns=$(jq '.metadata.vulnerabilities | to_entries | map(select(.value > 0)) | length' audit-results-post-fix.json)
    
    if [[ $remaining_vulns -gt 0 ]]; then
      log WARN "Some vulnerabilities require manual intervention or breaking changes"
      
      if [[ "$FORCE" == "true" ]]; then
        log WARN "Force flag enabled, attempting npm audit fix --force"
        npm audit fix --force
      else
        log INFO "Use --force flag to attempt force fixes (may cause breaking changes)"
      fi
    fi
  fi
  
  log SUCCESS "Vulnerability fixes applied"
}

# Run tests
run_tests() {
  log INFO "Running tests..."
  
  cd "$GUI_DIR"
  
  if [[ "$DRY_RUN" == "true" ]]; then
    log INFO "DRY RUN: Would run tests"
    return 0
  fi
  
  # Run the test suite
  if npm run test; then
    log SUCCESS "All tests passed"
    return 0
  else
    log ERROR "Tests failed"
    
    if [[ "$FORCE" == "true" ]]; then
      log WARN "Force flag enabled, continuing despite test failures"
      return 0
    else
      return 1
    fi
  fi
}

# Update Electron if needed
update_electron() {
  log INFO "Checking Electron version..."
  
  cd "$GUI_DIR"
  
  local current_version
  current_version=$(npm list electron --depth=0 --json 2>/dev/null | jq -r '.dependencies.electron.version // "not found"')
  
  if [[ "$current_version" == "not found" ]]; then
    log WARN "Electron not found in dependencies"
    return 0
  fi
  
  local latest_version
  latest_version=$(npm view electron version 2>/dev/null)
  
  log INFO "Current Electron version: $current_version"
  log INFO "Latest Electron version: $latest_version"
  
  # Extract major versions
  local current_major
  current_major=$(echo "$current_version" | cut -d. -f1)
  local latest_major
  latest_major=$(echo "$latest_version" | cut -d. -f1)
  
  local version_diff=$((latest_major - current_major))
  
  if [[ $version_diff -gt 10 ]]; then
    log WARN "Electron is significantly outdated ($version_diff major versions behind)"
    log WARN "Major Electron updates require manual review and testing"
    log INFO "Consider updating Electron in a separate PR with thorough testing"
  elif [[ $version_diff -gt 0 ]]; then
    log INFO "Electron is $version_diff major version(s) behind"
    log INFO "Consider updating to the latest stable version"
  else
    log SUCCESS "Electron is up to date"
  fi
}

# Generate security report
generate_report() {
  log INFO "Generating security report..."
  
  local report_file="$PROJECT_ROOT/logs/security-report-$(date +%Y%m%d-%H%M%S).md"
  
  if [[ "$DRY_RUN" == "true" ]]; then
    log INFO "DRY RUN: Would generate report at $report_file"
    return 0
  fi
  
  cat > "$report_file" << EOF
# Security Update Report

**Generated**: $(date)
**Script Version**: 1.0.0

## Summary

$(cd "$GUI_DIR" && npm audit --json 2>/dev/null | jq -r '.metadata.vulnerabilities | to_entries | map("- \(.key): \(.value)") | join("\n")' 2>/dev/null || echo "- Audit data not available")

## Actions Taken

- [x] Security audit completed
- [x] Dependencies updated
- [x] Vulnerabilities fixed
- [x] Tests executed
- [x] Electron version checked

## Recommendations

$(cd "$GUI_DIR" && if [[ -f "outdated.json" ]]; then
  echo "### Outdated Packages"
  jq -r 'to_entries | map("- \(.key): \(.value.current) → \(.value.wanted)") | join("\n")' outdated.json 2>/dev/null || echo "No outdated packages found"
else
  echo "No outdated package information available"
fi)

### Next Steps
1. Review any remaining vulnerabilities manually
2. Consider updating Electron if significantly outdated
3. Run full test suite before deployment
4. Monitor for new security advisories

---
Generated by security-update.sh
EOF

  log SUCCESS "Security report generated: $report_file"
}

# Main execution
main() {
  log INFO "Starting GaugeForge security update process..."
  
  if [[ "$DRY_RUN" == "true" ]]; then
    log INFO "Running in DRY RUN mode - no changes will be made"
  fi
  
  check_prerequisites
  backup_state
  
  # Run security processes
  if ! run_security_audit; then
    log WARN "Security audit found issues"
  fi
  
  update_dependencies
  fix_vulnerabilities
  update_electron
  
  # Run tests if not in dry run mode
  if [[ "$DRY_RUN" == "false" ]]; then
    if ! run_tests; then
      log ERROR "Tests failed after security updates"
      if [[ "$FORCE" == "false" ]]; then
        log ERROR "Use --force to continue despite test failures"
        exit 1
      fi
    fi
  fi
  
  generate_report
  
  log SUCCESS "Security update process completed successfully!"
  
  if [[ "$DRY_RUN" == "false" ]]; then
    log INFO "Review changes and commit if everything looks good"
    log INFO "Run 'git status' to see what was modified"
  fi
}

# Run main function
main "$@"