# Security Policy

## Supported Versions

| Version | Supported |
| ------- | --------- |
| `1.0.x` | Yes |

## Reporting a Vulnerability

Please do **not** open a public issue for security vulnerabilities. Report concerns privately through GitHub's **Report a vulnerability** button under the **Security** tab.

`cronbrew` parses strings strictly without `eval`, `Function`, dynamic `import`, filesystem writes, or network access. Even so, please report any unexpected ReDoS behavior, infinite scheduling loop, or XSS issue in the browser studio (`public/`).
