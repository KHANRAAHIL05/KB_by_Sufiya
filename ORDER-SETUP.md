# KB by Sufiya — Canadian orders

Choose one setup. Do not combine them. Stop the development server first.

## Existing local Step 10 dashboard

Save all files. From your project root in Git Bash run:

    git fetch origin feature/admin-orders-cad
    git show FETCH_HEAD:orders-cad.mjs > orders-cad.mjs
    node orders-cad.mjs 60

60 is a sample number of INR per CAD, not an exchange quote. Substitute your chosen price ratio in both commands. Review the preview, then run:

    node orders-cad.mjs 60 --apply
    npm run lint
    npm run build
    npm run dev

The updater expects the previously supplied Step 10 code. It stops on missing anchors. The backup under your home folder contains sensitive data. The updated server reads data/store-cad.json. The original INR store stays untouched. Do not publish either data file, uploads, backups or .env. Commit only reviewed source files.

## Fresh branch checkout

This branch includes an independent admin screen because the local Step 10 dashboard is absent from master. Use Node 22.12+ or Node 24 and npm install. Configure your Step 8 Clerk keys, FRONTEND_URL=http://localhost:3000, OWNER_EMAIL, OWNER_CLERK_ID and DATABASE_URL (shop.users schema). Also set INR_PER_CAD to your chosen conversion ratio before first run. The server copies the original INR data to an ignored CAD file on first read. Changing the ratio later does not reprice orders. Demo shipping CAD 7.50, free from CAD 250. Review sample filters, pricing and shipping before selling. Start with npm run dev. Do not run the local updater on this branch.

## Behaviour

Go to /admin. Expand an order to cancel before dispatch. Delete from dashboard archives a cancelled order and keeps customer history. No restore UI. Only verified admins can PATCH or DELETE. Test guest 401 and customer 403 on both routes with dummy data. Confirm customer history displays cancellation, historical INR totals stay in INR and dashboard CAD totals exclude cancelled orders. The demo records orders, not payment processing, refunds or tax calculation. Local JSON persistence and guest sessions remain development-only. Keep the server private.
