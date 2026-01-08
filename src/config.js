/**
 * 插件配置
 */

/**
 * 服务端 API 配置
 * 注意：base_url 提取出来，方便切换开发环境和生产环境
 */
export const API_CONFIG = {
  // 本地开发环境
//   BASE_URL: 'http://127.0.0.1:8009',
  
  // 生产环境
  BASE_URL: 'https://feishu-plugin.esecretary.cn',
};

/**
 * API 端点（根据平台动态构建）
 */
export const API_ENDPOINTS = {
  // 根据飞书用户ID获取用户信息接口
  getUserInfo: () => `/api/v1/user/info`,
  // 亚马逊关键词搜索接口
  amazonKeywordSearch: () => `/api/v1/sidebar/cbec/amazon/keyword-search`,
  // 1688关键词搜索接口
  alibaba1688KeywordSearch: () => `/api/v1/sidebar/cbec/1688/keyword-search`,
  // 生成分析报告接口
  generateAnalysisReport: () => `/api/v1/sidebar/cbec/generate-analysis-report`,
  // 获取套餐列表接口
  getPricingPlans: (serviceCode) => `/api/v1/pricing/service/${serviceCode}/plans`,
  // 创建订单接口
  createOrder: () => `/api/v1/payment/create-order`,
  // 查询订单状态接口
  queryOrder: (orderId) => `/api/v1/payment/query-order/${orderId}`,
  // 轮询订单状态接口
  pollOrder: (orderId) => `/api/v1/payment/poll-order/${orderId}`,
};

/**
 * 服务编码
 */
export const SERVICE_CODE = 'sidebar_cbec';

/**
 * 平台选项
 */
export const PLATFORM_OPTIONS = [
  { label: '亚马逊', value: 'amazon' },
  // 1688平台暂时屏蔽
  // { label: '1688', value: '1688' },
];

/**
 * 数据提取范围选项
 */
export const EXTRACT_RANGE_OPTIONS = [
  { label: '仅当前页', value: 'first_page' },
  { label: '前5页', value: 'first_5_pages' },
  { label: '前10页', value: 'first_10_pages' },
];

/**
 * 外部链接配置
 */
export const EXTERNAL_LINKS = {
  // 用户群链接
  USER_GROUP: 'https://applink.feishu.cn/client/chat/chatter/add_by_link?link_token=584offb8-211d-4f05-87ac-3f3f5a334a21',
};

/**
 * 样式主题配置（亚马逊风格 + 1688风格）
 */
export const STYLE_THEMES = {
  amazon: {
    // 主背景色
    '--style-bg-primary': '#FFFFFF',      // 全局界面底色（纯白）
    '--style-bg-content': '#F8F8F8',      // 内容区底色（卡片、内容区域）
    
    // 强调色
    '--style-color-accent': '#FF9900',     // 主强调色（亚马逊橙色，Logo、按钮主色）
    '--style-color-secondary': '#FFE6CC',  // 次要强调（标签背景、输入框聚焦边框）
    '--style-color-assistant': '#146EB4',  // 辅助色（链接、次要按钮）
    
    // 文本色
    '--style-text-primary': '#333333',     // 文本主色（标题、正文内容）
    '--style-text-secondary': '#666666',   // 文本次要（辅助信息）
    '--style-text-placeholder': '#999999', // 占位符文本
    
    // 边框和分割线
    '--style-border': '#DDDDDD',           // 边框/分割线（卡片边框、区域分割线）
    
    // 渐变（用于背景、按钮等）
    '--style-gradient-main': 'linear-gradient(135deg, #FF9900 0%, #FFB84D 100%)',
    
    // 卡片阴影
    '--style-card-shadow': '0 2px 8px rgba(0, 0, 0, 0.08)',
    
    // 交互效果
    '--style-hover-bg': 'rgba(255, 153, 0, 0.08)',  // 悬停背景
    '--style-active-bg': 'rgba(255, 153, 0, 0.15)', // 激活背景
  },
  alibaba: {
    // 主背景色
    '--style-bg-primary': '#FFFFFF',      // 全局界面底色（纯白）
    '--style-bg-content': '#F8F8F8',      // 内容区底色（卡片、内容区域）
    
    // 强调色（1688风格）
    '--style-color-accent': '#FF6600',     // 主强调色（1688橙红色）
    '--style-color-secondary': '#FFE8DB',  // 次要强调
    '--style-color-assistant': '#FF6600',  // 辅助色
    
    // 文本色
    '--style-text-primary': '#333333',     // 文本主色
    '--style-text-secondary': '#666666',   // 文本次要
    '--style-text-placeholder': '#999999', // 占位符文本
    
    // 边框和分割线
    '--style-border': '#DDDDDD',           // 边框/分割线
    
    // 渐变（用于背景、按钮等）
    '--style-gradient-main': 'linear-gradient(135deg, #FF6600 0%, #FF8533 100%)',
    
    // 卡片阴影
    '--style-card-shadow': '0 2px 8px rgba(0, 0, 0, 0.08)',
    
    // 交互效果
    '--style-hover-bg': 'rgba(255, 102, 0, 0.08)',  // 悬停背景
    '--style-active-bg': 'rgba(255, 102, 0, 0.15)', // 激活背景
  },
};

