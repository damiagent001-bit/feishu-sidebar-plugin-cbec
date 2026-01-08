# 跨境电商助手 - 快速开始

## 🚀 5分钟快速启动

### 1. 安装依赖

```bash
cd sidebar-plugin/cross-border-e-commerce
npm install
```

### 2. 配置环境

编辑 `src/config.js`，设置正确的 `BASE_URL`：

```javascript
export const API_CONFIG = {
  // 本地开发
  BASE_URL: 'http://127.0.0.1:8000',
  
  // 生产环境
  // BASE_URL: 'https://feishu-plugin.esecretary.cn',
};
```

### 3. 启动开发服务器

```bash
npm run dev
```

服务将在 `http://localhost:5173` 启动。

### 4. 在多维表格中测试

1. 打开任意多维表格
2. 点击 `插件` → `自定义插件` → `+新增插件`
3. 输入运行地址：`http://localhost:5173`
4. 点击确定并运行

### 5. 使用插件

1. **配置API Key**
   - 点击"获取"按钮，跳转到API Key管理平台
   - 创建API Key并复制
   - 粘贴到插件中并保存

2. **选择平台**
   - 选择"亚马逊"或"1688"

3. **搜索商品**
   - 输入关键词（如"鞋子"）
   - 设置页码（默认第1页，可输入任意页码）
   - 选择数据提取范围
   - 点击"搜索"

4. **查看数据**
   - 数据会自动写入表格
   - 如果是新建表格，会提示切换到新表格查看

## 📦 构建生产版本

```bash
npm run build
```

构建产物在 `dist/` 目录，可以直接部署。

## 🔧 常见问题

### Q: 如何切换开发/生产环境？

A: 编辑 `src/config.js`，修改 `BASE_URL` 的值。

### Q: 搜索失败怎么办？

A: 
1. 检查API Key是否正确
2. 检查网络连接
3. 查看浏览器控制台错误信息
4. 确认后端服务是否正常运行

### Q: 数据没有写入表格？

A:
1. 检查表格选择是否正确
2. 检查字段名是否匹配
3. 查看浏览器控制台日志
4. 确认商品ID字段是否存在

### Q: 智能点不足？

A:
1. 点击"购买会员"按钮
2. 选择合适的套餐
3. 完成支付后刷新用户信息

## 📚 更多文档

- [完整README](README.md)
- [后端API文档](../../server/app/modules/sidebar/cross_border_e_commerce/README.md)

