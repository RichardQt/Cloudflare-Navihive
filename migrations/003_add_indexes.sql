-- 003: 添加查询排序与过滤复合索引，加速 D1 首屏聚合查询
CREATE INDEX IF NOT EXISTS idx_groups_order ON groups(order_num);
CREATE INDEX IF NOT EXISTS idx_groups_public_order ON groups(is_public, order_num);
CREATE INDEX IF NOT EXISTS idx_sites_group_order ON sites(group_id, order_num);
CREATE INDEX IF NOT EXISTS idx_sites_public ON sites(is_public);
