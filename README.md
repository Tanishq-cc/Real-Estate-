# Getting Started with Create React App

This project was bootstrapped with [Create React App](https://github.com/facebook/create-react-app).

## Email verification backend

The signup flow sends a six-digit email verification code and creates the account only after the code is verified. The backend stores account records in MySQL, hashes passwords, and authenticates logins with a signed HttpOnly session cookie.

1. Install backend dependencies with `npm install --prefix backend`.
2. Create a MySQL database (for example, `estatehub`) with `CREATE DATABASE estatehub CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`. The backend creates its `users` table on startup; the configured MySQL user needs permission to create tables.
3. If you have not created `backend/.env`, copy `backend/.env.example` to it. Otherwise add `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_DATABASE`, `MYSQL_USER`, and `MYSQL_PASSWORD` to the existing file.
4. Set `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, and independent random `OTP_SECRET` and `SESSION_SECRET` values of at least 32 characters. For Gmail, use a Google App Password, not your regular account password.
5. Start the API with `npm run start:backend`.
6. In another terminal, start the frontend with `npm start`.

The API defaults to `http://localhost:4000` in development. On Vercel, the API is served from the same origin; configure `MYSQL_*`, `SMTP_*`, `OTP_SECRET`, and `SESSION_SECRET` as Vercel environment variables. Set `MYSQL_SSL=true` for a cloud MySQL provider that requires TLS. Never commit `backend/.env`.
For loopback MySQL hosts, the backend permits MySQL's RSA key retrieval for `caching_sha2_password`; remote MySQL connections should use TLS instead.

Run backend tests with `npm --prefix backend test`.

### Deploying the website and API to Vercel

Deploy this repository with its root directory set to the project root. Vercel serves the React app and the handlers under `api/` from the same deployment. In Vercel project settings, add the backend variables from `backend/.env.example`, using the cloud MySQL host (not `localhost`), `MYSQL_SSL=true`, and `CLIENT_ORIGIN=https://real-estate-sigma-navy.vercel.app`. Do not set `REACT_APP_API_URL` for this same-origin setup. OTP signup state is stored in MySQL so verification works across serverless function instances.

## Available Scripts

In the project directory, you can run:

### `npm start`

Runs the app in the development mode.\
Open [http://localhost:3000](http://localhost:3000) to view it in your browser.

The page will reload when you make changes.\
You may also see any lint errors in the console.

### `npm test`

Launches the test runner in the interactive watch mode.\
See the section about [running tests](https://facebook.github.io/create-react-app/docs/running-tests) for more information.

### `npm run build`

Builds the app for production to the `build` folder.\
It correctly bundles React in production mode and optimizes the build for the best performance.

The build is minified and the filenames include the hashes.\
Your app is ready to be deployed!

See the section about [deployment](https://facebook.github.io/create-react-app/docs/deployment) for more information.

### `npm run eject`

**Note: this is a one-way operation. Once you `eject`, you can't go back!**

If you aren't satisfied with the build tool and configuration choices, you can `eject` at any time. This command will remove the single build dependency from your project.

Instead, it will copy all the configuration files and the transitive dependencies (webpack, Babel, ESLint, etc) right into your project so you have full control over them. All of the commands except `eject` will still work, but they will point to the copied scripts so you can tweak them. At this point you're on your own.

You don't have to ever use `eject`. The curated feature set is suitable for small and middle deployments, and you shouldn't feel obligated to use this feature. However we understand that this tool wouldn't be useful if you couldn't customize it when you are ready for it.

## Learn More

You can learn more in the [Create React App documentation](https://facebook.github.io/create-react-app/docs/getting-started).

To learn React, check out the [React documentation](https://reactjs.org/).

### Code Splitting

This section has moved here: [https://facebook.github.io/create-react-app/docs/code-splitting](https://facebook.github.io/create-react-app/docs/code-splitting)

### Analyzing the Bundle Size

This section has moved here: [https://facebook.github.io/create-react-app/docs/analyzing-the-bundle-size](https://facebook.github.io/create-react-app/docs/analyzing-the-bundle-size)

### Making a Progressive Web App

This section has moved here: [https://facebook.github.io/create-react-app/docs/making-a-progressive-web-app](https://facebook.github.io/create-react-app/docs/making-a-progressive-web-app)

### Advanced Configuration

This section has moved here: [https://facebook.github.io/create-react-app/docs/advanced-configuration](https://facebook.github.io/create-react-app/docs/advanced-configuration)

### Deployment

This section has moved here: [https://facebook.github.io/create-react-app/docs/deployment](https://facebook.github.io/create-react-app/docs/deployment)

### `npm run build` fails to minify

This section has moved here: [https://facebook.github.io/create-react-app/docs/troubleshooting#npm-run-build-fails-to-minify](https://facebook.github.io/create-react-app/docs/troubleshooting#npm-run-build-fails-to-minify)
