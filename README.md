# Digital Board CMS - Backend API

Production-ready Node.js/Express & MongoDB backend for **Digital Board CMS MVP Scope**.

## Business Hierarchy
```text
Category ➔ Organization ➔ Branch/Location ➔ Zone (IN/OUT) ➔ Screen(s) ➔ Content
```

---

## Setup & Running
1. Clone / navigate to project directory.
2. Ensure `.env` is configured (DB URI & JWT Secret).
3. Run `npm install` to install dependencies.
4. Run `npm run seed` to populate initial database records and Super Admin credentials.
5. Run `npm run dev` to start server on `http://localhost:9000`.

---

## Default Super Admin Credentials
- **Email**: `admin@digitalboard.com`
- **Password**: `admin123`

---

## Postman Collection & Environment

Two files are included in the repository root for Postman testing:
1. **Collection**: [digital_board_cms.postman_collection.json](file:///e:/projects/kb/kb-backend/digital_board_cms.postman_collection.json)
2. **Environment**: [digital_board_cms.postman_environment.json](file:///e:/projects/kb/kb-backend/digital_board_cms.postman_environment.json)

### How to Use in Postman:
1. Open Postman ➔ Click **Import** ➔ Select `digital_board_cms.postman_collection.json` & `digital_board_cms.postman_environment.json`.
2. Select the `Digital Board CMS - Local Env` environment in the top right.
3. Run **Auth ➔ Login Super Admin** request. The test script will **automatically store the JWT token** into the `{{token}}` environment variable for all subsequent requests!
4. Test all endpoints: Dashboard Stats, Categories, Organizations, Branches, Zones, Screens, Single Upload, Reordering, and **⭐ Bulk Content Publishing**.
