create table if not exists app_settings (
    key varchar(80) primary key,
    value text not null,
    updated_at timestamptz not null default now()
);
