# Sample data for data-driven tests

Use these files to test the **Data-driven** feature in FlowMint Recorder.

## Files

| File | Format | Rows |
|------|--------|------|
| `data-driven-sample.csv` | CSV (header row = variable names) | 3 data rows |
| `data-driven-sample.json` | JSON (array of objects) | 3 objects |

## Variables

Both files use the same variables:

- **username** – e.g. `alice`, `bob`, `charlie`
- **password** – e.g. `secret123`, `pass456`, `test789`
- **role** – e.g. `admin`, `user`

## How to use

1. Open the **Data-driven** tab in the side panel.
2. Declare variable names: `username`, `password`, `role` (or use **Extract value to variable** in the Actions tab to add variables from the page).
3. Paste the contents of `data-driven-sample.csv` or `data-driven-sample.json` into the Data source text area, or type/copy the content below.
4. Select **CSV** or **JSON** as the data type.
5. Click **Run with data** – the test runs once per row (3 times with these samples).

### CSV (copy-paste)

```
username,password,role
alice,secret123,admin
bob,pass456,user
charlie,test789,user
```

### JSON (copy-paste)

```json
[
  { "username": "alice", "password": "secret123", "role": "admin" },
  { "username": "bob", "password": "pass456", "role": "user" },
  { "username": "charlie", "password": "test789", "role": "user" }
]
```

Record a test that uses `{{username}}` and `{{password}}` (or your variable names) in type/navigate steps; then run with data to execute the test once per row.
