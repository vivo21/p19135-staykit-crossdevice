const { Client } = require("pg");

const DB_URL =
  process.env.STAYKIT_DB_URL ||
  "postgres://postgres:clawhunt123@127.0.0.1:5433/staykit";

const DDL = `
CREATE SEQUENCE IF NOT EXISTS bookings_id_seq;

CREATE TABLE IF NOT EXISTS cities (
  id int PRIMARY KEY,
  name text NOT NULL,
  slug text NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS listings (
  id int PRIMARY KEY,
  name text NOT NULL,
  city_id int NOT NULL REFERENCES cities(id),
  address text NOT NULL,
  summary text NOT NULL,
  long_description text NOT NULL,
  rating numeric(2,1) NOT NULL,
  review_count int NOT NULL DEFAULT 0,
  cleaning_fee_cents int NOT NULL,
  host_name text NOT NULL,
  host_since int NOT NULL,
  host_response_rate int NOT NULL,
  house_rules jsonb NOT NULL DEFAULT '[]'::jsonb,
  cover text NOT NULL DEFAULT 'hero',
  status text NOT NULL DEFAULT 'published'
);

CREATE TABLE IF NOT EXISTS room_types (
  id int PRIMARY KEY,
  listing_id int NOT NULL REFERENCES listings(id),
  name text NOT NULL,
  max_guests int NOT NULL,
  base_price_cents int NOT NULL
);

CREATE TABLE IF NOT EXISTS prices (
  listing_id int NOT NULL REFERENCES listings(id),
  stay_date date NOT NULL,
  price_cents int NOT NULL,
  available boolean NOT NULL,
  PRIMARY KEY (listing_id, stay_date)
);

CREATE TABLE IF NOT EXISTS amenities (
  code text PRIMARY KEY,
  name text NOT NULL
);

CREATE TABLE IF NOT EXISTS listing_amenities (
  listing_id int NOT NULL REFERENCES listings(id),
  code text NOT NULL REFERENCES amenities(code),
  PRIMARY KEY (listing_id, code)
);

CREATE TABLE IF NOT EXISTS reviews (
  id int PRIMARY KEY,
  listing_id int NOT NULL REFERENCES listings(id),
  author text NOT NULL,
  rating int NOT NULL,
  body text NOT NULL,
  created_at date NOT NULL
);

CREATE TABLE IF NOT EXISTS bookings (
  id int PRIMARY KEY DEFAULT nextval('bookings_id_seq'),
  code text NOT NULL UNIQUE,
  listing_id int NOT NULL REFERENCES listings(id),
  check_in date NOT NULL,
  check_out date NOT NULL,
  nights int NOT NULL,
  guests int NOT NULL,
  total_cents int NOT NULL,
  status text NOT NULL DEFAULT 'confirmed',
  created_at timestamptz NOT NULL DEFAULT now()
);
`;

(async () => {
  const c = new Client({ connectionString: DB_URL });
  await c.connect();
  try {
    await c.query(DDL);
    const t = await c.query(
      "SELECT count(*)::int AS n FROM information_schema.tables WHERE table_schema='public'",
    );
    console.log(JSON.stringify({ ok: true, tables: t.rows[0].n }));
  } finally {
    await c.end();
  }
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
