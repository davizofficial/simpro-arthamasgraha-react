import pg from 'pg';

const { Pool } = pg;

function convertSqlToPostgres(sql) {
  let out = sql.trim();

  if (/^INSERT\s+OR\s+REPLACE\s+INTO\s+system_settings/i.test(out)) {
    out = out.replace(/^INSERT\s+OR\s+REPLACE\s+INTO\s+system_settings/i, 'INSERT INTO system_settings');
    out += ' ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value';
  } else if (/^INSERT\s+OR\s+IGNORE\s+INTO/i.test(out)) {
    out = out.replace(/^INSERT\s+OR\s+IGNORE\s+INTO/i, 'INSERT INTO');
    out += ' ON CONFLICT DO NOTHING';
  }

  // Case-insensitive LIKE parity with SQLite & scalar MAX(a, b) -> GREATEST(a, b)
  out = out.replace(/\bLIKE\b/gi, 'ILIKE');
  out = out.replace(/\bMAX\s*\(\s*([^,()]+)\s*,\s*([^()]+)\s*\)/gi, 'GREATEST($1, $2)');

  // Replace ? placeholders with $1, $2, ... outside single-quoted string literals
  let idx = 0;
  let result = '';
  let inString = false;
  for (let i = 0; i < out.length; i += 1) {
    const ch = out[i];
    if (ch === "'" && out[i - 1] !== '\\') {
      inString = !inString;
      result += ch;
    } else if (ch === '?' && !inString) {
      idx += 1;
      result += `$${idx}`;
    } else {
      result += ch;
    }
  }
  return result;
}

function shouldReturnId(sql) {
  if (!/^INSERT\s+INTO\b/i.test(sql)) return false;
  if (/\bRETURNING\b/i.test(sql)) return false;
  if (/^INSERT\s+INTO\s+(system_settings|role_has_permissions)\b/i.test(sql)) return false;
  return true;
}

function normalizeRow(row) {
  if (!row || typeof row !== 'object') return row;
  const out = {};
  for (const [k, v] of Object.entries(row)) {
    if (typeof v === 'string' && /^(count|total|s|total_projects|total_budget|total_spent|total_rab|total_realisasi|avg_progress|pending)$/i.test(k) && /^-?\d+(\.\d+)?$/.test(v)) {
      out[k] = Number(v);
    } else {
      out[k] = v;
    }
  }
  return out;
}

export function createPgCompatDb(connectionString) {
  const pool = new Pool({
    connectionString,
    ssl: connectionString.includes('localhost') || connectionString.includes('127.0.0.1') ? false : { rejectUnauthorized: false },
  });

  const makeStatement = (rawSql, runner = pool) => {
    const pgSql = convertSqlToPostgres(rawSql);
    return {
      async all(...params) {
        const res = await runner.query(pgSql, params);
        return res.rows.map(normalizeRow);
      },
      async get(...params) {
        const res = await runner.query(pgSql, params);
        return normalizeRow(res.rows[0]);
      },
      async run(...params) {
        const execSql = shouldReturnId(pgSql) ? `${pgSql} RETURNING id` : pgSql;
        const res = await runner.query(execSql, params);
        return {
          changes: res.rowCount ?? 0,
          lastInsertRowid: res.rows?.[0]?.id ?? null,
        };
      },
    };
  };

  return {
    isPostgres: true,
    pool,
    prepare(sql) {
      return makeStatement(sql, pool);
    },
    async exec(sql) {
      await pool.query(sql);
    },
    transaction(fn) {
      return async (...args) => {
        const client = await pool.connect();
        try {
          await client.query('BEGIN');
          const txDb = {
            prepare: (sql) => makeStatement(sql, client),
          };
          const result = await fn(...args, txDb);
          await client.query('COMMIT');
          return result;
        } catch (err) {
          await client.query('ROLLBACK');
          throw err;
        } finally {
          client.release();
        }
      };
    },
  };
}
