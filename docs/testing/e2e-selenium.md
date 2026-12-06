# Selenium WebDriver 4 & Grid 4 Universal E2E Testing Guide (TS · Python · Java · C#)

> Part of [Universal Generic E2E Testing (8 Drivers from 1 Node Graph)](./01-universal-e2e-one-graph-all-drivers.md)

LeanUI compiles any single Node Graph into production **Selenium WebDriver 4** (W3C WebDriver + BiDi) E2E suites across **4 enterprise languages** — **TypeScript**, **Python (`pytest`)**, **Java (`JUnit 5` + Maven)**, and **C# (`NUnit` + .NET 8)** — complete with a ready-to-run **Docker Compose Selenium Grid 4** (`Hub` + Chrome, Firefox & Edge nodes) and **Lean 4 formal proof certificates**.

---

## 1. Multi-Language Bindings from One Node Graph

| Language | Flag | Generated Test Runner & Build Files | Run Command |
|---|---|---|---|
| **TypeScript** | `--lang ts` | `package.json`, `tsconfig.json`, `tests/selenium/<app>.spec.ts` | `npm ci && npm test` |
| **Python** | `--lang python` | `requirements.txt`, `pytest.ini`, `tests/test_<app>_selenium.py` | `pip install -r requirements.txt && pytest -v` |
| **Java** | `--lang java` | `pom.xml`, `src/test/java/com/leanui/<App>SeleniumTest.java` | `mvn test` |
| **C# (.NET 8)** | `--lang csharp` | `<App>SeleniumTests.csproj`, `Tests/<App>SeleniumTests.cs` | `dotnet test` |

Generate any binding from CLI or **Testing Studio → `🌐 Universal E2E` → Selenium WebDriver 4**:

```bash
leanui test e2e --driver selenium --lang ts
leanui test e2e --driver selenium --lang python
leanui test e2e --driver selenium --lang java
leanui test e2e --driver selenium --lang csharp
```

---

## 2. Docker Selenium Grid 4 Out of the Box

Every generated Selenium project includes `docker-compose.selenium-grid.yml` spinning up a complete Selenium 4 Hub + Chrome + Firefox + Edge cluster:

```bash
# 1. Start Selenium Grid 4 locally
docker compose -f docker-compose.selenium-grid.yml up -d

# 2. Point any language binding at the Grid Hub
SELENIUM_REMOTE_URL=http://localhost:4444/wd/hub BASE_URL=http://host.docker.internal:4173 npm test
```

---

## 3. Flagship Samples Powered by Selenium 4 + Lean 4 Proofs

- **`e2e_ecommerce_checkout_testing`**: Verifies cart bounds (`itemCount <= 10`), stock conservation (`itemCount + stockRemaining <= 10`), and wallet deduction across Chrome, Firefox, and Edge.
- **`e2e_auth_rbac_security_testing`**: Verifies brute-force lockout (`!isLocked || !isAuthenticated`) and MFA admin elevation (`roleLevel < 2 || (isAuthenticated && mfaVerified)`).

```bash
leanui test sample e2e_ecommerce_checkout_testing
leanui test sample e2e_auth_rbac_security_testing
```

See also: [Appium 2 Guide](./e2e-appium.md) · [Browser E2E Runners Guide](./e2e-browser-runners.md) · [Lean 4 Proof Series](../testing-proofs/01-why-formal-proofs-plus-e2e-testing.md).
