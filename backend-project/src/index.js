const express = require('express');
const cors = require('cors');
const session = require('express-session');
const { initDb } = require('./db');

const app = express();

app.use(express.json());
app.use(
	cors({
		origin: true,
		credentials: true,
	})
);

app.use(
	session({
		secret: process.env.SESSION_SECRET || 'dev-secret',
		resave: false,
		saveUninitialized: false,
		cookie: { secure: false },
	})
);

// Mount routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/spare-parts', require('./routes/sparePartRoutes'));
app.use('/api/stock-ins', require('./routes/stockInRoutes'));
app.use('/api/stock-outs', require('./routes/stockOutRoutes'));
app.use('/api/reports', require('./routes/reportRoutes'));

const PORT = process.env.PORT || 3000;

async function start() {
	try {
		await initDb();
		app.listen(PORT, () => console.log(`Server listening on port ${PORT}`));
	} catch (e) {
		console.error('Failed to start server', e);
		process.exit(1);
	}
}

start();

