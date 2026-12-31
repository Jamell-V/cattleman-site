CREATE TABLE IF NOT EXISTS products(id TEXT PRIMARY KEY,data TEXT,stock TEXT DEFAULT '{}',genders TEXT DEFAULT '[]',active INTEGER DEFAULT 1,sort INTEGER DEFAULT 0,updated_at TEXT);
CREATE TABLE IF NOT EXISTS orders(id TEXT PRIMARY KEY,created_at TEXT,status TEXT DEFAULT 'pending',source TEXT DEFAULT 'website',customer_name TEXT DEFAULT '',phone TEXT DEFAULT '',address TEXT DEFAULT '',delivery TEXT DEFAULT '',delivery_fee REAL DEFAULT 0,subtotal REAL DEFAULT 0,total REAL DEFAULT 0,note TEXT DEFAULT '',items TEXT DEFAULT '[]',stock_applied INTEGER DEFAULT 0,pay TEXT);
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT DEFAULT '{}',updated_at TEXT);
CREATE TABLE IF NOT EXISTS records(id TEXT PRIMARY KEY,kind TEXT,data TEXT DEFAULT '{}',created_at TEXT);
CREATE TABLE IF NOT EXISTS secrets(key TEXT PRIMARY KEY,value TEXT);
CREATE TABLE IF NOT EXISTS web_events(id INTEGER PRIMARY KEY AUTOINCREMENT,created_at TEXT,kind TEXT,vid TEXT,page TEXT,item TEXT,label TEXT);
CREATE TABLE IF NOT EXISTS reviews(id INTEGER PRIMARY KEY AUTOINCREMENT,created_at TEXT,pid TEXT,name TEXT,rating INTEGER,body TEXT DEFAULT '',photos TEXT DEFAULT '[]',approved INTEGER DEFAULT 0,source TEXT DEFAULT 'customer');
CREATE TABLE IF NOT EXISTS cm_subscribers(id INTEGER PRIMARY KEY AUTOINCREMENT,email TEXT UNIQUE,token TEXT,created_at TEXT,unsubscribed_at TEXT);
CREATE TABLE IF NOT EXISTS cm_announced(product_id TEXT PRIMARY KEY,at TEXT);
CREATE TABLE IF NOT EXISTS cm_campaigns(id INTEGER PRIMARY KEY AUTOINCREMENT,items TEXT,created_at TEXT);
CREATE TABLE IF NOT EXISTS cm_mail_queue(id INTEGER PRIMARY KEY AUTOINCREMENT,campaign_id INTEGER,subscriber_id INTEGER,sent_at TEXT,tries INTEGER DEFAULT 0,error TEXT);
CREATE TABLE IF NOT EXISTS customers(id TEXT PRIMARY KEY,created_at TEXT,name TEXT,email TEXT,phone TEXT DEFAULT '',pass TEXT,photo TEXT);
CREATE TABLE IF NOT EXISTS customer_sessions(token_hash TEXT PRIMARY KEY,cid TEXT,created_at TEXT);
CREATE INDEX IF NOT EXISTS ix_orders_created ON orders(created_at);
CREATE INDEX IF NOT EXISTS ix_events_created ON web_events(created_at);

CREATE TABLE IF NOT EXISTS cm_sms(id INTEGER PRIMARY KEY AUTOINCREMENT,sender TEXT,body TEXT,amount REAL,used_by TEXT,received_at TEXT,UNIQUE(sender,body));
