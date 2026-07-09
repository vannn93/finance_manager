/**
 * One-time script to hash any plain-text passwords in data.json
 * Run with: node hash_passwords.js
 */
const bcrypt = require('bcrypt');
const { readDB, writeDB } = require('./utils/db');

async function hashPasswords() {
    const db = readDB();
    let changed = 0;

    for (const user of db.users) {
        // Skip if already hashed (bcrypt hashes start with $2b$ or $2a$)
        if (user.password.startsWith('$2b$') || user.password.startsWith('$2a$')) {
            console.log(`[SKIP] ${user.username} (${user.name || 'N/A'}) - already hashed`);
            continue;
        }

        // Skip demo user
        if (user.username === 'demo') {
            console.log(`[SKIP] demo user`);
            continue;
        }

        const hashed = await bcrypt.hash(user.password, 10);
        console.log(`[HASH] ${user.username} (${user.name || 'N/A'}) - plain "${user.password}" → hashed`);
        user.password = hashed;
        changed++;
    }

    if (changed > 0) {
        writeDB(db);
        console.log(`\n✅ ${changed} password(s) hashed and saved.`);
    } else {
        console.log('\n✅ All passwords are already hashed. No changes needed.');
    }
}

hashPasswords().catch(err => {
    console.error('Error:', err);
    process.exit(1);
});
