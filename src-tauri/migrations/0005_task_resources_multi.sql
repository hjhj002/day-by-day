create table if not exists task_resources (
    id uuid primary key,
    task_id uuid not null references tasks(id) on delete cascade,
    kind varchar(12) not null
        check (kind in ('folder', 'app', 'website')),
    target text not null,
    position integer not null default 0,
    created_at timestamptz not null default now()
);

create index if not exists idx_task_resources_task_id
    on task_resources(task_id, position);

-- Migrate the former single-value columns into the multi-resource table.
insert into task_resources (id, task_id, kind, target, position)
select gen_random_uuid(), id, 'folder', folder_path, 0
from tasks
where folder_path is not null and trim(folder_path) <> '';

insert into task_resources (id, task_id, kind, target, position)
select gen_random_uuid(), id, 'app', app_target, 1
from tasks
where app_target is not null and trim(app_target) <> '';

insert into task_resources (id, task_id, kind, target, position)
select gen_random_uuid(), id, 'website', website_url, 2
from tasks
where website_url is not null and trim(website_url) <> '';

alter table tasks drop column if exists folder_path;
alter table tasks drop column if exists app_target;
alter table tasks drop column if exists website_url;
