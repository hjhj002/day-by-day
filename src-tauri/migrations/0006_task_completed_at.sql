alter table tasks add column if not exists completed_at timestamptz;

-- 给已有的已完成任务补一个完成时间（以最近更新时间为近似值），
-- 升级后“过去完成的任务”就不会再留在今日清单里。
update tasks
set completed_at = updated_at
where completed = true and completed_at is null;
