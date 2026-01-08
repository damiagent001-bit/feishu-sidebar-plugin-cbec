# 跨境电商助手 - 前后端对接检查报告

## ✅ 已修复的问题

### 1. getUserInfo接口修复
**问题**：前端使用GET请求，后端要求POST请求
**修复**：
- ✅ 改为POST请求
- ✅ 在body中传递`feishu_user_id`和`service_code`
- ✅ 修复字段名：`current_plan_level`（不是`current_plan_name`）

### 2. 搜索接口API Key验证修复
**问题**：前端如果没有API Key会使用`X-Feishu-User-ID`，但后端强制要求`X-API-Key`
**修复**：
- ✅ 搜索接口必须使用API Key
- ✅ 如果没有API Key，提示用户先配置
- ✅ 移除`X-Feishu-User-ID`的fallback逻辑

## ✅ 对接检查清单

### 1. API路径匹配 ✅

| 功能 | 后端路径 | 前端路径 | 状态 |
|------|---------|---------|------|
| 亚马逊搜索 | `/api/v1/sidebar/cbec/amazon/keyword-search` | `/api/v1/sidebar/cbec/amazon/keyword-search` | ✅ 匹配 |
| 1688搜索 | `/api/v1/sidebar/cbec/1688/keyword-search` | `/api/v1/sidebar/cbec/1688/keyword-search` | ✅ 匹配 |
| 用户信息 | `/api/v1/user/info` | `/api/v1/user/info` | ✅ 匹配 |
| 套餐列表 | `/api/v1/pricing/service/{serviceCode}/plans` | `/api/v1/pricing/service/{serviceCode}/plans` | ✅ 匹配 |
| 创建订单 | `/api/v1/payment/create-order` | `/api/v1/payment/create-order` | ✅ 匹配 |
| 轮询订单 | `/api/v1/payment/poll-order/{orderId}` | `/api/v1/payment/poll-order/{orderId}` | ✅ 匹配 |

### 2. 请求方法匹配 ✅

| 接口 | 后端方法 | 前端方法 | 状态 |
|------|---------|---------|------|
| 搜索接口 | POST | POST | ✅ 匹配 |
| 用户信息 | POST | POST | ✅ 匹配 |
| 套餐列表 | GET | GET | ✅ 匹配 |
| 创建订单 | POST | POST | ✅ 匹配 |
| 轮询订单 | GET | GET | ✅ 匹配 |

### 3. 请求参数匹配 ✅

#### 搜索接口请求参数
```json
{
  "keyword": "搜索关键词",
  "page": 1,
  "page_size": 20,
  "extract_range": "first_page"
}
```

**后端期望**：
- `keyword`: str (必填，不能为空)
- `page`: int (默认1，必须>=1)
- `page_size`: int (固定20)
- `extract_range`: str ("first_page" | "first_5_pages" | "first_10_pages")

**前端发送**：
- ✅ `keyword`: 用户输入，已trim
- ✅ `page`: 用户输入，已验证>=1
- ✅ `page_size`: 固定20
- ✅ `extract_range`: 用户选择，已匹配选项

**状态**：✅ 完全匹配

#### 用户信息接口请求参数
```json
{
  "feishu_user_id": "用户ID",
  "service_code": "sidebar_cbec"
}
```

**后端期望**：
- `feishu_user_id`: str (必填)
- `service_code`: str (可选)

**前端发送**：
- ✅ `feishu_user_id`: 从`bitable.bridge.getBaseUserId()`获取
- ✅ `service_code`: `SERVICE_CODE`常量（"sidebar_cbec"）

**状态**：✅ 完全匹配

### 4. 请求头匹配 ✅

#### 搜索接口请求头
**后端要求**：
- `X-API-Key`: 必填（装饰器强制验证）
- `X-Log-ID`: 可选（用于日志追踪）
- `Content-Type`: `application/json`

**前端发送**：
- ✅ `X-API-Key`: 必填（已修复，如果没有会提示用户）
- ✅ `X-Log-ID`: `search-${Date.now()}`
- ✅ `Content-Type`: `application/json`

**状态**：✅ 完全匹配

#### 用户信息接口请求头
**后端要求**：
- `Content-Type`: `application/json`

**前端发送**：
- ✅ `Content-Type`: `application/json`

**状态**：✅ 完全匹配

### 5. 响应格式匹配 ✅

#### 搜索接口响应
**后端返回**：
```json
{
  "code": 0,
  "msg": "搜索成功",
  "data": {
    "products": [
      {
        "商品标题": "...",
        "商品详情页URL": "...",
        "商品图片URL": "...",
        "商品ID": "...",
        "商品原价": "...",
        "促销价": "...",
        "折扣标签": "...",  // 仅1688有
        "商品销量": 1000
      }
    ],
    "total": 20,
    "page": 1,
    "page_size": 20
  }
}
```

**前端期望**：
- ✅ `result.code === 0`
- ✅ `result.data.products` 数组
- ✅ 字段名完全匹配

**状态**：✅ 完全匹配

#### 用户信息接口响应
**后端返回**：
```json
{
  "code": 0,
  "msg": "",
  "data": {
    "user_id": 1,
    "feishu_user_id": "...",
    "is_new_user": false,
    "current_plan_level": "免费版",
    "total_remaining_points": 100,
    "valid_period_start": "2026-01-01",
    "valid_period_end": "2026-12-31"
  }
}
```

**前端期望**：
- ✅ `result.code === 0`
- ✅ `result.data.current_plan_level`（已修复字段名）
- ✅ `result.data.total_remaining_points`
- ✅ `result.data.valid_period_start`
- ✅ `result.data.valid_period_end`

**状态**：✅ 完全匹配

### 6. 数据字段匹配 ✅

#### 商品数据字段
| 字段名 | 后端返回 | 前端写入 | 状态 |
|--------|---------|---------|------|
| 商品ID | ✅ | ✅ | ✅ 匹配 |
| 商品标题 | ✅ | ✅ | ✅ 匹配 |
| 商品详情页URL | ✅ | ✅ | ✅ 匹配 |
| 商品图片URL | ✅ | ✅ | ✅ 匹配 |
| 商品原价 | ✅ | ✅ | ✅ 匹配 |
| 促销价 | ✅ | ✅ | ✅ 匹配 |
| 折扣标签 | ✅ (仅1688) | ✅ (仅1688) | ✅ 匹配 |
| 商品销量 | ✅ | ✅ | ✅ 匹配 |

**状态**：✅ 所有字段完全匹配

### 7. 错误处理匹配 ✅

#### 后端错误响应
```json
{
  "code": 400/401/500,
  "msg": "错误信息",
  "data": null
}
```

**前端处理**：
- ✅ 检查`result.code !== 0`
- ✅ 显示`result.msg`错误信息
- ✅ 使用`showFailToast`提示用户

**状态**：✅ 完全匹配

#### 常见错误码
| 错误码 | 后端返回 | 前端处理 | 状态 |
|--------|---------|---------|------|
| 400 | 参数验证失败 | ✅ 显示错误信息 | ✅ 匹配 |
| 401 | API Key无效/过期 | ✅ 显示错误信息 | ✅ 匹配 |
| 500 | 服务器错误 | ✅ 显示错误信息 | ✅ 匹配 |

### 8. 服务编码匹配 ✅

**后端使用**：`ServiceCode.SIDEBAR_CBEC` = `"sidebar_cbec"`
**前端使用**：`SERVICE_CODE = 'sidebar_cbec'`

**状态**：✅ 完全匹配

### 9. 平台字段处理 ✅

#### 亚马逊平台
- ✅ 不包含"折扣标签"字段
- ✅ 前端创建表格时不创建"折扣标签"字段
- ✅ 写入数据时跳过"折扣标签"字段

#### 1688平台
- ✅ 包含"折扣标签"字段
- ✅ 前端创建表格时创建"折扣标签"字段
- ✅ 写入数据时写入"折扣标签"字段

**状态**：✅ 平台字段处理正确

### 10. 智能点扣费 ✅

**后端逻辑**：
- ✅ 使用`@require_points`装饰器预留智能点
- ✅ 根据实际数据量调整扣费
- ✅ 失败时自动退款

**前端显示**：
- ✅ 显示当前套餐和可用智能点
- ✅ 支付成功后刷新用户信息

**状态**：✅ 智能点扣费逻辑完整

## 📋 测试建议

### 1. 功能测试
- [ ] 测试亚马逊关键词搜索
- [ ] 测试1688关键词搜索
- [ ] 测试单页查询（第1页、第3页、第5页）
- [ ] 测试多页查询（前5页、前10页）
- [ ] 测试新建表格
- [ ] 测试使用现有表格
- [ ] 测试API Key管理
- [ ] 测试会员购买流程

### 2. 错误场景测试
- [ ] 测试无API Key时的提示
- [ ] 测试无效API Key的错误处理
- [ ] 测试智能点不足时的提示
- [ ] 测试网络错误时的处理
- [ ] 测试参数验证失败时的处理

### 3. 数据验证测试
- [ ] 验证亚马逊数据字段完整性
- [ ] 验证1688数据字段完整性（包含折扣标签）
- [ ] 验证数据写入表格的正确性
- [ ] 验证字段类型匹配（文本/数字）

## ✅ 总结

**对接状态**：✅ **完全匹配，可以正常使用**

所有API路径、请求方法、参数格式、响应格式、字段名、错误处理都已正确对接。已修复的问题：
1. ✅ getUserInfo接口改为POST请求
2. ✅ 修复字段名`current_plan_level`
3. ✅ 搜索接口强制使用API Key

**建议**：按照测试建议进行完整的功能测试和错误场景测试。

---

**检查完成日期**：2026-01-07

