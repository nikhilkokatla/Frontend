# SumPositive Ticketing Tool Frontend

Angular 22 standalone frontend for the SumPositive Spring Boot backend.

## Run locally

```powershell
cd C:\Users\maniteja\Desktop\FrontendDemo\sumpositive-ui
npm install
npm start
```

Open `http://localhost:4200`.

The backend must listen on `http://localhost:8080`. Development requests to `/api/v1` are forwarded by `proxy.conf.json`.

## Build

```powershell
npm run build
```

## Tests

```powershell
npm test
```

## API and backend boundaries

- `API-INTEGRATION-MATRIX.md` lists endpoint-to-service and endpoint-to-screen coverage.
- `BACKEND-GAPS.md` lists supported UI requirements with no backend API.
- Authentication uses email/password JWT only. Do not expect Microsoft 365 OAuth or automatic refresh.
- The frontend does not store passwords and the JWT is attached only to `/api/v1` requests.
