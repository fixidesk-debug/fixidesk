-- Enable required extensions
create extension if not exists vector;

-- Organizations
create table if not exists organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz default now()
);

-- Profiles mapping users to orgs
create table if not exists profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  org_id uuid references organizations(id) on delete cascade,
  created_at timestamptz default now()
);

-- Tickets
create table if not exists tickets (
  id uuid primary key default gen_random_uuid(),
  org_id uuid references organizations(id) on delete cascade,
  title text not null,
  status text default 'open',
  created_by uuid,
  created_at timestamptz default now()
);

-- Ticket messages
create table if not exists ticket_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid references tickets(id) on delete cascade,
  org_id uuid references organizations(id) on delete cascade,
  user_id uuid,
  role text check (role in ('user','agent','assistant')) default 'user',
  content text not null,
  created_at timestamptz default now()
);

-- Documents
create table if not exists documents (
  id uuid primary key default gen_random_uuid(),
  org_id uuid references organizations(id) on delete cascade,
  title text not null,
  source_url text,
  token_count int,
  ingested_at timestamptz,
  created_at timestamptz default now()
);

-- Document chunks with vector embedding
create table if not exists document_chunks (
  id uuid primary key default gen_random_uuid(),
  document_id uuid references documents(id) on delete cascade,
  org_id uuid references organizations(id) on delete cascade,
  content text not null,
  embedding vector(1536),
  created_at timestamptz default now()
);

-- RLS
alter table organizations enable row level security;
alter table profiles enable row level security;
alter table tickets enable row level security;
alter table ticket_messages enable row level security;
alter table documents enable row level security;
alter table document_chunks enable row level security;

-- Policies: allow users to access rows with their org_id
create policy if not exists org_select_tickets on tickets for select using (exists (
  select 1 from profiles p where p.user_id = auth.uid() and p.org_id = tickets.org_id
));
create policy if not exists org_insert_tickets on tickets for insert with check (true);

create policy if not exists org_select_messages on ticket_messages for select using (exists (
  select 1 from profiles p where p.user_id = auth.uid() and p.org_id = ticket_messages.org_id
));
create policy if not exists org_insert_messages on ticket_messages for insert with check (true);

create policy if not exists org_select_documents on documents for select using (exists (
  select 1 from profiles p where p.user_id = auth.uid() and p.org_id = documents.org_id
));
create policy if not exists org_insert_documents on documents for insert with check (true);

create policy if not exists org_select_doc_chunks on document_chunks for select using (exists (
  select 1 from profiles p where p.user_id = auth.uid() and p.org_id = document_chunks.org_id
));
create policy if not exists org_insert_doc_chunks on document_chunks for insert with check (true);
