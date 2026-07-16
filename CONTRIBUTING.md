# Contributing to FlowMint Recorder

Thank you for your interest in contributing to FlowMint Recorder! This document provides guidelines and instructions for contributing to the project.

## Code of Conduct

- Be respectful and inclusive
- Provide constructive feedback
- Focus on what is best for the community
- Show empathy towards other community members

## Getting Started

### Prerequisites

- Node.js 18+ and npm
- Chrome, Firefox, or Edge browser for testing
- Git for version control
- Basic knowledge of TypeScript, React, and Chrome Extension APIs

### Development Setup

1. Fork the repository
2. Clone your fork:
   ```bash
   git clone https://github.com/your-username/Record_Project.git
   cd Record_Project
   ```

3. Install dependencies:
   ```bash
   npm install
   ```

4. Build the extension:
   ```bash
   npm run build
   ```

5. Load the extension in your browser (see [README.md](README.md) — Quick start)

6. Start development mode:
   ```bash
   npm run dev
   ```

## Development Guidelines

### Code Style

#### TypeScript

- **Strict Mode**: Always use TypeScript strict mode
- **No `any` Types**: Avoid using `any`; use proper types or `unknown`
- **Type Imports**: Use `import type` for type-only imports
- **Naming Conventions**:
  - Variables and functions: `camelCase`
  - Classes and interfaces: `PascalCase`
  - Constants: `UPPER_SNAKE_CASE`
  - Private members: prefix with `_` (optional)

Example:
```typescript
// Good
interface UserAction {
  id: string;
  type: ActionType;
}

function processAction(action: UserAction): void {
  // ...
}

// Bad
interface user_action {
  id: any;
  type: any;
}

function process_action(action: any) {
  // ...
}
```

#### React

- **Functional Components**: Always use functional components with hooks
- **Component Files**: One component per file
- **Props Interface**: Define props interface above component
- **Hooks**: Follow Rules of Hooks
- **Event Handlers**: Prefix with `handle` (e.g., `handleClick`)

Example:
```typescript
interface ButtonProps {
  label: string;
  onClick: () => void;
  disabled?: boolean;
}

export function Button({ label, onClick, disabled = false }: ButtonProps) {
  const handleClick = () => {
    if (!disabled) {
      onClick();
    }
  };
  
  return (
    <button onClick={handleClick} disabled={disabled}>
      {label}
    </button>
  );
}
```

#### File Organization

```
src/
├── sidepanel/           # React UI components
│   ├── components/      # Reusable UI components
│   ├── store/          # State management
│   └── App.tsx         # Main app component
├── content/            # Content scripts
├── background/         # Service worker
├── exporters/          # Code generators
├── types/              # TypeScript type definitions
└── utils/              # Shared utilities
```

### Documentation

#### JSDoc Comments

All public functions, classes, and interfaces must have JSDoc comments:

```typescript
/**
 * Generate a unique CSS selector for an element
 * Prioritizes data-testid, id, and other stable attributes
 * 
 * @param element - The DOM element to generate a selector for
 * @returns A unique CSS selector string
 * @throws {Error} If element is not a valid DOM element
 */
export function generateSelector(element: Element): string {
  // Implementation
}
```

#### Inline Comments

- Explain **why**, not **what**
- Use comments for complex logic only
- Keep comments up-to-date with code changes

```typescript
// Good: Explains why
// Use double-click simulation because native event doesn't bubble
simulateDoubleClick(element);

// Bad: States the obvious
// Click the element
element.click();
```

### Error Handling

#### Always Handle Errors

```typescript
// Good
try {
  await sendToBackground({ type: 'ACTION' });
} catch (error) {
  console.error('Failed to send action:', error);
  // Show user-friendly error message
  showErrorNotification('Unable to record action');
}

// Bad
await sendToBackground({ type: 'ACTION' }); // Unhandled promise
```

#### User-Friendly Error Messages

```typescript
// Good
throw new Error('Unable to generate selector: element has no identifying attributes');

// Bad
throw new Error('Selector generation failed');
```

### Testing

#### Manual Testing Checklist

Before submitting a PR, test the following:

- [ ] Extension loads without errors
- [ ] Can start/stop recording
- [ ] Actions are captured correctly
- [ ] Assertions work as expected
- [ ] Export to all languages generates valid syntax
- [ ] Works in Chrome, Firefox, and Edge
- [ ] No console errors
- [ ] UI is responsive and intuitive

#### Testing on Different Sites

Test your changes on:
- Static websites (simple forms)
- Single Page Applications (SPAs)
- Sites with dynamic content
- Sites with iframes (note limitations)
- Sites with Shadow DOM

### Git Workflow

#### Branches

- `main` - Stable, production-ready code
- `develop` - Integration branch for features
- `feature/feature-name` - New features
- `fix/bug-name` - Bug fixes
- `docs/update-name` - Documentation updates

#### Commit Messages

Follow Conventional Commits format:

```
type(scope): description

[optional body]

[optional footer]
```

Types:
- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation changes
- `style`: Code style changes (formatting, etc.)
- `refactor`: Code refactoring
- `test`: Adding or updating tests
- `chore`: Maintenance tasks

Examples:
```
feat(recorder): add support for drag and drop events

fix(export): escape special characters in Python strings

docs(readme): add installation instructions for Firefox
```

#### Pull Requests

1. **Create a Feature Branch**
   ```bash
   git checkout -b feature/my-feature
   ```

2. **Make Changes and Commit**
   ```bash
   git add .
   git commit -m "feat(scope): description"
   ```

3. **Push to Your Fork**
   ```bash
   git push origin feature/my-feature
   ```

4. **Create Pull Request**
   - Use a clear, descriptive title
   - Reference related issues
   - Describe what changed and why
   - Include screenshots for UI changes
   - List any breaking changes

5. **PR Template**
   ```markdown
   ## Description
   Brief description of changes
   
   ## Type of Change
   - [ ] Bug fix
   - [ ] New feature
   - [ ] Breaking change
   - [ ] Documentation update
   
   ## Testing
   - [ ] Tested in Chrome
   - [ ] Tested in Firefox
   - [ ] Tested in Edge
   - [ ] Added/updated tests
   
   ## Screenshots (if applicable)
   
   ## Related Issues
   Closes #123
   ```

## Extension Policy Compliance

### Permissions

Only request necessary permissions. When adding new permissions:

1. Document why the permission is needed
2. Add justification in `manifest.json` comments
3. Update README.md with permission explanations

### Content Security Policy

- No inline scripts
- No eval() or Function() constructor
- Load resources from extension only
- Use nonce for any dynamic content

### Privacy

- All data stored locally
- No external server requests
- No analytics or telemetry
- Clear data handling in privacy policy

## Adding New Features

### Adding a New Action Type

1. Add type to `src/types/actions.ts`:
   ```typescript
   export interface MyAction extends BaseAction {
     type: 'myAction';
     // Add specific fields
   }
   ```

2. Update recorder in `src/content/recorder.ts`:
   ```typescript
   function handleMyAction(event: Event): void {
     // Capture and send action
   }
   ```

3. Update all exporters to handle new type

4. Add UI support in ActionItem component

### Adding a New Language Exporter

1. Create `src/exporters/mylanguage.ts`:
   ```typescript
   import { BaseExporter } from './base';
   
   export class MyLanguageExporter extends BaseExporter {
     // Implement required methods
   }
   ```

2. Register in `src/exporters/index.ts`

3. Add to ExportPanel dropdown

4. Test generated code syntax

## Questions or Need Help?

- Open an issue for bugs or feature requests
- Use discussions for questions
- Tag maintainers for urgent issues

## License

By contributing, you agree that your contributions will be licensed under the same license as the project (MIT License).

---

Thank you for contributing to FlowMint Recorder!
