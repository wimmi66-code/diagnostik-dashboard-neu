-- Minimaler Ersatz für Supabase auth (nur lokale Tests)
create schema auth;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as
$$ select nullif(current_setting('test.uid', true), '')::uuid $$;
create role authenticated nologin;
