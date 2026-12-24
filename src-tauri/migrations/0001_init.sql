create table if not exists task_lists (
    id uuid primary key,
    name varchar(40) not null unique,
    color varchar(7) not null,
    position integer not null default 0,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table if not exists tasks (
    id uuid primary key,
    list_id uuid not null references task_lists(id) on delete cascade,
    title varchar(120) not null,
    note text,
    schedule varchar(12) not null
        check (schedule in ('today', 'tomorrow', 'later', 'inbox', 'past')),
    completed boolean not null default false,
    priority varchar(12) not null default 'medium'
        check (priority in ('low', 'medium', 'high')),
    scheduled_time time,
    position integer not null default 0,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table if not exists task_steps (
    id uuid primary key,
    task_id uuid not null references tasks(id) on delete cascade,
    title varchar(120) not null,
    done boolean not null default false,
    position integer not null default 0,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index if not exists idx_tasks_list_id on tasks(list_id);
create index if not exists idx_tasks_schedule on tasks(schedule, completed);
create index if not exists idx_task_steps_task_id on task_steps(task_id, position);

insert into task_lists (id, name, color, position) values
    ('00000000-0000-4000-8000-000000000001', '产品设计', '#78e5ad', 0),
    ('00000000-0000-4000-8000-000000000002', '个人成长', '#f0c66d', 1),
    ('00000000-0000-4000-8000-000000000003', '生活日常', '#7fb6e5', 2)
on conflict (id) do nothing;

insert into tasks
    (id, list_id, title, note, schedule, completed, priority, scheduled_time, position)
values
    ('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', '整理年度复盘的故事线', '把这份复盘讲成一个清晰、有行动感的故事。', 'today', false, 'high', '09:30', 0),
    ('10000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', '给新用户引导流程画完状态图', '先走通主路径，再把容易迷路的两个分支标出来。', 'today', false, 'medium', '11:30', 1),
    ('10000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000001', '回复设计评审里的 3 条建议', '把意见合并成一张修改清单，只回复需要共同决策的部分。', 'today', false, 'medium', '14:00', 2),
    ('10000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000003', '预约周末的普拉提课', '给这一周留一个真正放松的晚上。', 'today', false, 'low', '18:30', 3),
    ('10000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000002', '晨间自由书写 10 分钟', null, 'today', true, 'low', '07:30', 4),
    ('10000000-0000-4000-8000-000000000006', '00000000-0000-4000-8000-000000000001', '确认本周版本发布时间', null, 'today', true, 'high', '10:00', 5),
    ('10000000-0000-4000-8000-000000000007', '00000000-0000-4000-8000-000000000003', '午饭后散步 15 分钟', null, 'today', true, 'low', '12:30', 6),
    ('10000000-0000-4000-8000-000000000008', '00000000-0000-4000-8000-000000000001', '准备用户访谈提纲', '把好奇心放在问题前面，少问“会不会”，多问“上一次是什么时候”。', 'tomorrow', false, 'high', '10:00', 7),
    ('10000000-0000-4000-8000-000000000009', '00000000-0000-4000-8000-000000000002', '读完《设计中的设计》第二章', null, 'tomorrow', false, 'medium', '20:30', 8),
    ('10000000-0000-4000-8000-000000000010', '00000000-0000-4000-8000-000000000003', '整理换季衣橱', null, 'later', false, 'low', null, 9),
    ('10000000-0000-4000-8000-000000000011', '00000000-0000-4000-8000-000000000002', '给每周五加一个小小的收尾仪式', '可以只是关掉电脑前，写下本周最值得记住的一件事。', 'inbox', false, 'low', null, 10),
    ('10000000-0000-4000-8000-000000000012', '00000000-0000-4000-8000-000000000003', '把阳台的绿植浇一遍', null, 'past', true, 'low', null, 11)
on conflict (id) do nothing;

insert into task_steps (id, task_id, title, done, position) values
    ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', '梳理三个关键判断', true, 0),
    ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', '补齐数据与用户原声', false, 1),
    ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', '写出结尾的行动建议', false, 2),
    ('20000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000002', '画出首次进入的关键路径', true, 0),
    ('20000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000002', '补上离开与返回的状态', false, 1),
    ('20000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000008', '确定最想弄清的 3 个问题', false, 0),
    ('20000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000008', '请团队补充反例', false, 1),
    ('20000000-0000-4000-8000-000000000008', '10000000-0000-4000-8000-000000000008', '试问一次并删掉诱导性问题', false, 2)
on conflict (id) do nothing;
