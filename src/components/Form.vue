<script setup>
import { ref, reactive, computed, onMounted, onUnmounted, inject, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { bitable } from '@lark-base-open/js-sdk';
import { 
  ElMessage, 
  ElButton, 
  ElInput, 
  ElInputNumber, 
  ElSelect, 
  ElOption, 
  ElCheckbox, 
  ElCheckboxGroup,
  ElRadio, 
  ElRadioGroup,
  ElCollapse,
  ElCollapseItem
} from 'element-plus';
import MembershipPlan from './MembershipPlan.vue';
import {
  API_CONFIG,
  API_ENDPOINTS,
  PLATFORM_OPTIONS,
  EXTRACT_RANGE_OPTIONS,
  SERVICE_CODE,
  EXTERNAL_LINKS,
} from '../config.js';

const { t } = useI18n();

// 注入样式主题切换函数
const setStyleTheme = inject('setStyleTheme', null);

// Element Plus 消息提示封装
const showSuccessToast = (message) => {
  ElMessage.success(message);
};

const showFailToast = (message) => {
  ElMessage.error(message);
};

const showToast = (message) => {
  ElMessage.info(message);
};

// localStorage Key 常量
const API_KEY_STORAGE_NAME = 'feishu_plugin_api_key_cbec';
const REMEMBER_API_KEY_STORAGE_NAME = 'feishu_plugin_remember_api_key_cbec';

// 保存 API Key 到 localStorage
const saveApiKeyToStorage = (value) => {
  try {
    if (value && value.trim()) {
      localStorage.setItem(API_KEY_STORAGE_NAME, value.trim());
      localStorage.setItem(REMEMBER_API_KEY_STORAGE_NAME, 'true');
    } else {
      localStorage.removeItem(API_KEY_STORAGE_NAME);
      localStorage.removeItem(REMEMBER_API_KEY_STORAGE_NAME);
    }
  } catch (e) {
    console.error('Failed to save API Key to localStorage:', e);
  }
};

// 从 localStorage 读取 API Key
const loadApiKeyFromStorage = () => {
  try {
    const savedApiKey = localStorage.getItem(API_KEY_STORAGE_NAME);
    const rememberStatus = localStorage.getItem(REMEMBER_API_KEY_STORAGE_NAME);
    if (savedApiKey && rememberStatus === 'true') {
      return savedApiKey;
    }
    return null;
  } catch (e) {
    console.error('Failed to load API Key from localStorage:', e);
    return null;
  }
};

// 删除 localStorage 中的 API Key
const removeApiKeyFromStorage = () => {
  try {
    localStorage.removeItem(API_KEY_STORAGE_NAME);
    localStorage.removeItem(REMEMBER_API_KEY_STORAGE_NAME);
  } catch (e) {
    console.error('Failed to remove API Key from localStorage:', e);
  }
};

// 套餐页面显示状态
const showMembershipPlan = ref(false);
// 当前会员类型
const currentPlan = ref('free');

// 平台选择
const selectedPlatform = ref('amazon');

// API Key
const apiKey = ref('');
const rememberApiKey = ref(false);

// 表格选择
const tableOption = ref('create');
const selectedTableId = ref('');
const tableMetaList = ref([]);

// 表单数据
const formData = reactive({
  keyword: '',
  page: 1,
  extractRange: 'first_page',
  // 高级选项
  startPrice: '',
  endPrice: '',
  discountOnly: '',
  sort: '',
  // 1688过滤参数（拆分为友好字段）
  filterFiltId: [], // 过滤条件（多选）：48小时发货(1), 7+天包换(2), 赠运费险(3), 免费赊账(4)
  filterActivityType: [], // 优惠类型（多选）：包邮(1), 产地货源(2), 伙拼(3), 手机专享价(4)
  filterCity: '', // 地区
  filterQuantityBegin: '', // 起订量
  // 保留原始filter字段用于向后兼容（已废弃，由上面字段组合生成）
  filter: '',
});

// 高级选项折叠面板状态（数组，包含展开的项名称）
const advancedOptionsCollapse = ref([]);

// 会员信息卡片
const membershipInfo = reactive({
  plan: '免费版',
  totalRemainingPoints: 0,
  validPeriodStart: null,
  validPeriodEnd: null,
  desc: '每次搜索，根据实际获取的数据量扣费，1条数据=1个智能点',
});

// 加载状态
const loading = ref(false);
const generatingReport = ref(false);

// 飞书用户ID
const feishuUserId = ref('');

// 保存搜索结果（用于生成分析报告）
const lastSearchResult = ref(null);
// 分析报告结果
const analysisReport = ref(null);
// 从表格加载数据的状态
const loadingTableData = ref(false);

// 获取表格列表
const loadTables = async () => {
  try {
    const tableList = await bitable.base.getTableMetaList();
    tableMetaList.value = tableList.map(meta => ({
      text: meta.name,
      value: meta.id
    }));
    
    try {
      const selection = await bitable.base.getSelection();
      if (selection.tableId) {
        selectedTableId.value = selection.tableId;
      }
    } catch (e) {
      // 忽略选择错误
    }
  } catch (error) {
    console.error('Failed to load tables:', error);
    showFailToast(t('error'));
  }
};

// 获取用户信息
const getUserInfo = async () => {
  try {
    const feishuUserIdValue = await bitable.bridge.getBaseUserId();
    feishuUserId.value = feishuUserIdValue;
    
    if (!feishuUserIdValue) {
      return;
    }
    
    // 调用获取用户信息接口（POST请求，body中传递参数）
    const response = await fetch(`${API_CONFIG.BASE_URL}${API_ENDPOINTS.getUserInfo()}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        feishu_user_id: feishuUserIdValue,
        service_code: SERVICE_CODE, // 传递服务编码，后端返回该服务的智能点
      }),
    });
    
    const result = await response.json();
    
    if (result.code === 0 && result.data) {
      const userInfo = result.data;
      // 使用正确的字段名：current_plan_level（不是current_plan_name）
      membershipInfo.plan = userInfo.current_plan_level || '免费版';
      membershipInfo.totalRemainingPoints = userInfo.total_remaining_points || 0;
      membershipInfo.validPeriodStart = userInfo.valid_period_start;
      membershipInfo.validPeriodEnd = userInfo.valid_period_end;
    }
  } catch (error) {
    console.error('Failed to get user info:', error);
  }
};

// 打开用户群链接
const openUserGroup = () => {
  window.open(EXTERNAL_LINKS.USER_GROUP, '_blank');
};

// 打开套餐选择页面
const openMembershipPlan = () => {
  showMembershipPlan.value = true;
};

// 关闭套餐选择页面
const closeMembershipPlan = () => {
  showMembershipPlan.value = false;
};

// 获取 API Key
const getApiKey = async () => {
  try {
    const feishuUserIdValue = await bitable.bridge.getBaseUserId();
    
    if (!feishuUserIdValue) {
      showFailToast('无法获取飞书用户ID');
      return;
    }
    
    showToast('正在获取绑定链接...');
    
    const response = await fetch(`${API_CONFIG.BASE_URL}/api/v1/user/api-key/bind-link`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        feishu_user_id: feishuUserIdValue,
      }),
    });
    
    const result = await response.json();
    
    if (result.code === 0 && result.data && result.data.bind_url) {
      setTimeout(() => {
        window.open(result.data.bind_url, '_blank');
      }, 100);
      showSuccessToast('正在跳转到API Key管理平台...');
    } else {
      showFailToast(result.msg || '获取绑定链接失败');
    }
  } catch (error) {
    console.error('Failed to get API Key:', error);
    showFailToast('获取 API Key 失败: ' + error.message);
  }
};

// 处理购买
const handlePurchase = async (order) => {
  if (!order) {
    return;
  }
  
  closeMembershipPlan();
  await new Promise(resolve => setTimeout(resolve, 2000));
  await getUserInfo();
  showSuccessToast('支付成功！会员信息已更新');
};

// 创建表格
const createTable = async (platform) => {
  try {
    const base = bitable.base;
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const hour = String(now.getHours()).padStart(2, '0');
    const minute = String(now.getMinutes()).padStart(2, '0');
    const second = String(now.getSeconds()).padStart(2, '0');
    const tableName = `跨境电商商品数据_${month}${day}_${hour}${minute}${second}`;
    
    const { tableId } = await base.addTable({
      name: tableName,
    });
    
    const table = await base.getTableById(tableId);
    const defaultFields = await table.getFieldMetaList();
    const defaultField = defaultFields[0];
    
    const fieldMap = {};
    
    // 使用默认字段作为商品ID
    await table.setField(defaultField.id, { name: '商品ID' });
    fieldMap['商品ID'] = defaultField.id;
    
    // 创建其他字段（根据平台决定是否包含折扣标签）
    const fields = [
      { name: '商品标题', type: 1 },
      { name: '商品详情页URL', type: 1 },
      { name: '商品图片URL', type: 1 },
      { name: '商品原价', type: 1 },
      { name: '促销价', type: 1 },
      { name: '商品销量', type: 2 },
    ];
    
    // 1688平台需要折扣标签字段
    if (platform === '1688') {
      fields.push({ name: '折扣标签', type: 1 });
    }
    
    for (const field of fields) {
      const fieldId = await table.addField({
        type: field.type,
        name: field.name,
      });
      fieldMap[field.name] = fieldId;
    }
    
    return { table, fieldMap, tableName, tableId };
  } catch (error) {
    console.error('Failed to create table:', error);
    showFailToast(t('createTableFailed') + ': ' + error.message);
    throw error;
  }
};

// 写入数据到表格
const writeDataToTable = async (products) => {
  try {
    let table;
    let fieldMap;
    let createdTableName = null;
    const platform = selectedPlatform.value; // 获取当前平台
    
    if (tableOption.value === 'create') {
      const result = await createTable(platform);
      table = await bitable.base.getTableById(result.tableId);
      fieldMap = result.fieldMap;
      createdTableName = result.tableName;
    } else {
      if (!selectedTableId.value) {
        showFailToast(t('selectTableRequired'));
        return;
      }
      table = await bitable.base.getTableById(selectedTableId.value);
      const fieldList = await table.getFieldMetaList();
      fieldMap = {};
      
      // 根据平台决定需要的字段
      const fieldNames = ['商品ID', '商品标题', '商品详情页URL', '商品图片URL', '商品原价', '促销价', '商品销量'];
      if (platform === '1688') {
        fieldNames.push('折扣标签');
      }
      
      for (const field of fieldList) {
        if (fieldNames.includes(field.name)) {
          fieldMap[field.name] = field.id;
        }
      }
      
      // 创建缺失的字段（根据平台决定是否包含折扣标签）
      const existingFieldNames = Object.keys(fieldMap);
      const requiredFields = [
        { name: '商品ID', type: 1 },
        { name: '商品标题', type: 1 },
        { name: '商品详情页URL', type: 1 },
        { name: '商品图片URL', type: 1 },
        { name: '商品原价', type: 1 },
        { name: '促销价', type: 1 },
        { name: '商品销量', type: 2 },
      ];
      
      // 1688平台需要折扣标签字段
      if (platform === '1688') {
        requiredFields.push({ name: '折扣标签', type: 1 });
      }
      
      for (const field of requiredFields) {
        if (!existingFieldNames.includes(field.name)) {
          const fieldId = await table.addField({
            type: field.type,
            name: field.name,
          });
          fieldMap[field.name] = fieldId;
        }
      }
    }
    
    // 批量写入数据
    const records = [];
    
    for (const product of products) {
      const fields = {};
      
      // 商品ID是主键
      if (product['商品ID']) {
        fields[fieldMap['商品ID']] = String(product['商品ID']);
      } else {
        continue; // 跳过没有商品ID的记录
      }
      
      if (product['商品标题'] && fieldMap['商品标题']) {
        fields[fieldMap['商品标题']] = String(product['商品标题']);
      }
      if (product['商品详情页URL'] && fieldMap['商品详情页URL']) {
        fields[fieldMap['商品详情页URL']] = String(product['商品详情页URL']);
      }
      if (product['商品图片URL'] && fieldMap['商品图片URL']) {
        fields[fieldMap['商品图片URL']] = String(product['商品图片URL']);
      }
      if (product['商品原价'] && fieldMap['商品原价']) {
        fields[fieldMap['商品原价']] = String(product['商品原价']);
      }
      if (product['促销价'] && fieldMap['促销价']) {
        fields[fieldMap['促销价']] = String(product['促销价']);
      }
      // 折扣标签（仅1688有，亚马逊没有）
      if (product['折扣标签'] !== null && product['折扣标签'] !== undefined && fieldMap['折扣标签']) {
        fields[fieldMap['折扣标签']] = String(product['折扣标签']);
      }
      if (product['商品销量'] !== null && product['商品销量'] !== undefined && fieldMap['商品销量']) {
        const sales = Number(product['商品销量']);
        if (!isNaN(sales)) {
          fields[fieldMap['商品销量']] = Math.floor(sales);
        }
      }
      
      if (Object.keys(fields).length > 0) {
        records.push({ fields });
      }
    }
    
    if (records.length > 0) {
      const recordIds = await table.addRecords(records);
      let successMessage = `成功写入 ${recordIds.length} 条数据！`;
      
      if (tableOption.value === 'create' && createdTableName) {
        try {
          const selection = await bitable.base.getSelection();
          if (selection.tableId !== table.id) {
            successMessage += `请切换到表格"${createdTableName}"查看数据。`;
          } else {
            successMessage += `数据已保存到表格中。`;
          }
        } catch (e) {
          successMessage += `数据已保存到表格中。`;
        }
      } else {
        successMessage += `数据已保存到表格中。`;
      }
      
      showSuccessToast(successMessage);
    } else {
      showFailToast('没有数据可写入');
    }
  } catch (error) {
    console.error('Failed to write data:', error);
    showFailToast(t('writeDataFailed') + ': ' + error.message);
    throw error;
  }
};

// 处理平台切换
const handlePlatformChange = (platform) => {
  selectedPlatform.value = platform;
  // 切换样式主题
  if (setStyleTheme) {
    setStyleTheme(platform === '1688' ? 'alibaba' : 'amazon');
  }
};

// 构建1688过滤参数字符串
const buildFilterString = () => {
  const filterParts = [];
  
  // filtId（过滤条件）
  if (formData.filterFiltId && formData.filterFiltId.length > 0) {
    const filtIdValues = formData.filterFiltId.sort().join(',');
    filterParts.push(`filtId:${filtIdValues}`);
  }
  
  // activityType（优惠类型）
  if (formData.filterActivityType && formData.filterActivityType.length > 0) {
    const activityValues = formData.filterActivityType.sort().join(',');
    filterParts.push(`activityType:${activityValues}`);
  }
  
  // city（地区）
  if (formData.filterCity && formData.filterCity.trim()) {
    filterParts.push(`city:${formData.filterCity.trim()}`);
  }
  
  // quantityBegin（起订量）
  if (formData.filterQuantityBegin && formData.filterQuantityBegin.trim()) {
    const quantity = formData.filterQuantityBegin.trim();
    // 验证是否为数字
    if (!isNaN(quantity) && parseFloat(quantity) > 0) {
      filterParts.push(`quantityBegin:${quantity}`);
    }
  }
  
  return filterParts.length > 0 ? filterParts.join(';') : '';
};

// 提交搜索
const handleSubmit = async () => {
  // 验证关键词
  if (!formData.keyword || !formData.keyword.trim()) {
    showFailToast(t('keywordRequired'));
    return;
  }
  
  // 验证页码
  if (formData.page < 1) {
    showFailToast('页码必须大于等于1');
    return;
  }
  
  // 验证表格选择
  if (tableOption.value === 'existing' && !selectedTableId.value) {
    showFailToast(t('selectTableRequired'));
    return;
  }
  
  // 验证API Key（搜索接口必须使用API Key）
  if (!apiKey.value || !apiKey.value.trim()) {
    showFailToast('请先配置API Key，搜索功能需要使用API Key进行鉴权');
    return;
  }
  
  loading.value = true;
  
  try {
    // 根据平台选择接口
    const endpoint = selectedPlatform.value === 'amazon' 
      ? API_ENDPOINTS.amazonKeywordSearch()
      : API_ENDPOINTS.alibaba1688KeywordSearch();
    
    const headers = {
      'Content-Type': 'application/json',
      'X-Log-ID': `search-${Date.now()}`,
      'X-API-Key': apiKey.value.trim(), // 搜索接口必须使用API Key
    };
    
    // 构建请求体（包含高级选项）
    const requestBody = {
        keyword: formData.keyword.trim(),
        page: formData.page,
        page_size: 20,
        extract_range: formData.extractRange,
    };
    
    // 1688平台高级选项（包括价格、折扣、排序、过滤等）
    if (selectedPlatform.value === '1688') {
      // 价格选项
      if (formData.startPrice && formData.startPrice.trim()) {
        requestBody.start_price = formData.startPrice.trim();
      }
      if (formData.endPrice && formData.endPrice.trim()) {
        requestBody.end_price = formData.endPrice.trim();
      }
      if (formData.discountOnly && formData.discountOnly.trim()) {
        requestBody.discount_only = formData.discountOnly.trim();
      }
      // 排序选项
      if (formData.sort && formData.sort.trim()) {
        requestBody.sort = formData.sort.trim();
      }
      // 构建filter字符串（从友好字段组合）
      const filterString = buildFilterString();
      if (filterString) {
        requestBody.filter = filterString;
      }
    }
    
    // 打印前端发送的请求参数（用于调试）
    console.log('🔵 [前端发送请求] 平台:', selectedPlatform.value);
    console.log('🔵 [前端发送请求] 请求体:', JSON.stringify(requestBody, null, 2));
    console.log('🔵 [前端发送请求] 表单数据:', {
      keyword: formData.keyword,
      startPrice: formData.startPrice,
      endPrice: formData.endPrice,
      discountOnly: formData.discountOnly,
      page: formData.page,
      extractRange: formData.extractRange,
    });
    
    const response = await fetch(`${API_CONFIG.BASE_URL}${endpoint}`, {
      method: 'POST',
      headers: headers,
      body: JSON.stringify(requestBody),
    });
    
    const result = await response.json();
    
    console.log('API Response:', result);
    
    if (result.code === 0 && result.data && result.data.products) {
      const products = result.data.products;
      
      // 检查数据量限制（最多500行）
      if (products.length > 500) {
        showFailToast(`商品数量过多（${products.length} 个），生成分析报告最多支持 500 条数据，请减少搜索范围`);
        lastSearchResult.value = null;
        await writeDataToTable(products); // 仍然写入表格
        await getUserInfo();
        return;
      }
      
      // 保存搜索结果，用于生成分析报告
      lastSearchResult.value = {
        platform: selectedPlatform.value,
        keyword: formData.keyword.trim(),
        products: products,
      };
      
      await writeDataToTable(products);
      await getUserInfo();
    } else {
      showFailToast(result.msg || t('searchFailed'));
      lastSearchResult.value = null;
    }
  } catch (error) {
    console.error('Submit error:', error);
    showFailToast(t('searchFailed') + ': ' + error.message);
    lastSearchResult.value = null; // 搜索失败时清除
  } finally {
    loading.value = false;
  }
};

// 保存API Key
const saveApiKey = () => {
  if (rememberApiKey.value) {
    saveApiKeyToStorage(apiKey.value);
    showSuccessToast('API Key已保存');
  } else {
    removeApiKeyFromStorage();
  }
};

// 清除API Key
const clearApiKey = () => {
  apiKey.value = '';
  rememberApiKey.value = false;
  removeApiKeyFromStorage();
  showSuccessToast('API Key已清除');
};

// 格式化 Markdown 文本为 HTML
const formatMarkdown = (text) => {
  if (!text) return '';
  // 简单的 Markdown 转 HTML（只处理标题和粗体）
  let html = text
    .replace(/^### (.*$)/gim, '<h3>$1</h3>')
    .replace(/^## (.*$)/gim, '<h2>$1</h2>')
    .replace(/^# (.*$)/gim, '<h1>$1</h1>')
    .replace(/\*\*(.*?)\*\*/gim, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/gim, '<em>$1</em>')
    .replace(/\n/gim, '<br>');
  return html;
};

// 从表格读取商品数据
const loadProductsFromTable = async () => {
  if (!selectedTableId.value) {
    showFailToast('请先选择一个表格');
    return;
  }
  
  if (!apiKey.value || !apiKey.value.trim()) {
    showFailToast('请先配置 API Key');
    return;
  }
  
  loadingTableData.value = true;
  
  try {
    const table = await bitable.base.getTableById(selectedTableId.value);
    if (!table) {
      showFailToast('无法获取表格，请检查表格是否存在');
      return;
    }
    
    // 获取字段列表
    const fieldList = await table.getFieldMetaList();
    const fieldMap = {};
    
    // 构建字段映射
    for (const field of fieldList) {
      fieldMap[field.id] = field.name;
    }
    
    // 需要的字段
    const requiredFields = ['商品ID', '商品标题', '商品原价', '促销价', '商品销量'];
    if (selectedPlatform.value === '1688') {
      requiredFields.push('折扣标签');
    }
    
    // 检查是否有必需的字段
    const fieldNames = Object.values(fieldMap);
    const hasRequiredFields = requiredFields.some(fieldName => fieldNames.includes(fieldName));
    
    if (!hasRequiredFields) {
      showFailToast(`表格中缺少必需的字段。需要的字段：${requiredFields.join('、')}`);
      return;
    }
    
    // 获取所有记录
    let allRecords = [];
    let pageToken = null;
    let hasMore = true;
    
    while (hasMore) {
      const recordsParams = {
        pageSize: 5000
      };
      
      if (pageToken) {
        recordsParams.pageToken = pageToken;
      }
      
      const recordsResult = await table.getRecords(recordsParams);
      const pageRecords = recordsResult.records || [];
      allRecords = allRecords.concat(pageRecords);
      
      hasMore = recordsResult.hasMore || false;
      pageToken = recordsResult.pageToken || null;
      
      if (!hasMore) {
        break;
      }
    }
    
    if (allRecords.length === 0) {
      showFailToast('表格中没有数据');
      return;
    }
    
    // 转换为商品数据格式
    const products = [];
    const idFieldId = Object.keys(fieldMap).find(id => fieldMap[id] === '商品ID');
    
    // 辅助函数：从字段值中提取文本
    const extractFieldValue = (value) => {
      if (value === null || value === undefined) {
        return null;
      }
      
      // 如果是字符串或数字，直接返回
      if (typeof value === 'string' || typeof value === 'number') {
        return value;
      }
      
      // 如果是对象，尝试提取文本值
      if (typeof value === 'object') {
        // 超链接字段：{ text: '...', link: '...' }
        if (value.text !== undefined) {
          return value.text;
        }
        // 附件字段：数组格式
        if (Array.isArray(value) && value.length > 0) {
          // 附件字段通常包含对象，提取第一个的文本或URL
          const firstItem = value[0];
          if (typeof firstItem === 'string') {
            return firstItem;
          }
          if (firstItem && firstItem.text) {
            return firstItem.text;
          }
          if (firstItem && firstItem.url) {
            return firstItem.url;
          }
        }
        // 其他对象类型，尝试 JSON.stringify 或返回空
        try {
          // 如果是简单的对象，尝试提取常见属性
          if (value.value !== undefined) {
            return value.value;
          }
          if (value.name !== undefined) {
            return value.name;
          }
          // 最后尝试转换为字符串
          return JSON.stringify(value);
        } catch (e) {
          return null;
        }
      }
      
      return String(value);
    };
    
    for (const record of allRecords) {
      const product = {};
      
      // 遍历字段，提取数据
      for (const [fieldId, fieldName] of Object.entries(fieldMap)) {
        const rawValue = record.fields[fieldId];
        const value = extractFieldValue(rawValue);
        
        if (fieldName === '商品ID') {
          product[fieldName] = value ? String(value) : null;
        } else if (fieldName === '商品销量') {
          // 尝试转换为数字
          if (value !== null && value !== undefined) {
            const numValue = typeof value === 'number' ? value : Number(value);
            product[fieldName] = isNaN(numValue) ? null : numValue;
          } else {
            product[fieldName] = null;
          }
        } else if (fieldName === '折扣标签') {
          product[fieldName] = value ? String(value) : null;
        } else {
          product[fieldName] = value ? String(value) : null;
        }
      }
      
      // 必须有商品ID才能添加
      if (product['商品ID'] && product['商品ID'] !== 'null' && product['商品ID'] !== 'undefined') {
        products.push(product);
      }
    }
    
    if (products.length === 0) {
      showFailToast('表格中没有有效的商品数据（缺少商品ID）');
      return;
    }
    
    // 检查数据量限制（最多500行）
    if (products.length > 500) {
      showFailToast(`表格中商品数量过多（${products.length} 个），生成分析报告最多支持 500 条数据，当前仅加载前 500 条`);
      products.splice(500); // 只保留前500条
    }
    
    // 默认关键词，不从表格名称提取
    const keyword = '跨境电商商品数据';
    
    // 保存数据，用于生成分析报告
    lastSearchResult.value = {
      platform: selectedPlatform.value,
      keyword: keyword,
      products: products,
      source: 'table' // 标记数据来源
    };
    
    showSuccessToast(`成功从表格加载 ${products.length} 个商品数据，可以生成分析报告`);
    
  } catch (error) {
    console.error('Failed to load products from table:', error);
    showFailToast('从表格加载数据失败: ' + error.message);
  } finally {
    loadingTableData.value = false;
  }
};

// 下载图片
const downloadImage = async (url) => {
  try {
    if (!url) {
      showFailToast('图片链接为空');
      return;
    }
    
    try {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      
      const urlParts = url.split('/');
      const fileName = urlParts[urlParts.length - 1].split('?')[0] || 'analysis_report.png';
      
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = fileName;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      setTimeout(() => {
        URL.revokeObjectURL(blobUrl);
      }, 100);
      
      showSuccessToast('图片下载中...');
    } catch (fetchError) {
      console.warn('直接下载失败，尝试打开链接:', fetchError);
      if (typeof window !== 'undefined' && window.open) {
        window.open(url, '_blank');
        showToast('由于跨域限制，已在新标签页打开图片，请右键保存');
      }
    }
  } catch (error) {
    console.error('下载图片失败:', error);
    showFailToast('下载图片失败: ' + error.message);
  }
};

// 生成分析报告
const generateAnalysisReport = async () => {
  if (!lastSearchResult.value) {
    showFailToast('请先进行搜索，获取商品数据后再生成分析报告');
    return;
  }
  
  // 验证API Key
  if (!apiKey.value || !apiKey.value.trim()) {
    showFailToast('请先配置 API Key');
    return;
  }
  
  generatingReport.value = true;
  analysisReport.value = null;
  
  // 验证数据
  if (!lastSearchResult.value.products || lastSearchResult.value.products.length === 0) {
    showFailToast('商品数据为空，无法生成分析报告');
    generatingReport.value = false;
    return;
  }
  
  // 记录发送的数据（用于调试）
  console.log('准备发送分析报告请求:', {
    platform: lastSearchResult.value.platform,
    keyword: lastSearchResult.value.keyword,
    products_count: lastSearchResult.value.products.length,
    first_product: lastSearchResult.value.products[0],
  });
  
  try {
    const requestPayload = {
      platform: lastSearchResult.value.platform,
      keyword: lastSearchResult.value.keyword,
      products: lastSearchResult.value.products,
      prompt: '', // 用户自定义提示词（可选，后续可以添加输入框）
      aspect_ratio: '16:9',
      image_size: '4K',
    };
    
    console.log('发送分析报告请求，数据量:', {
      products_count: requestPayload.products.length,
      payload_size: JSON.stringify(requestPayload).length,
    });
    
    const response = await fetch(`${API_CONFIG.BASE_URL}${API_ENDPOINTS.generateAnalysisReport()}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Log-ID': `analysis-${Date.now()}`,
        'X-API-Key': apiKey.value.trim(),
      },
      body: JSON.stringify(requestPayload),
    });
    
    const result = await response.json();
    
    console.log('Analysis Report Response:', result);
    
    if (result.code === 0 && result.data) {
      analysisReport.value = result.data;
      
      // 更新剩余智能点（如果后端返回了）
      if (result.total_remaining_points !== undefined && result.total_remaining_points !== null) {
        membershipInfo.totalRemainingPoints = result.total_remaining_points;
      } else {
        // 如果后端没有返回，则主动刷新
        await getUserInfo();
      }
      
      // 检查是否有图片
      if (result.data.image_data && result.data.image_data.image_url) {
        showSuccessToast('分析报告生成成功！包含 AI 分析总结和可视化图片');
      } else if (result.data.summary) {
        showSuccessToast('分析报告生成成功！包含 AI 分析总结（图片生成失败，请重试）');
      } else {
        showSuccessToast('分析报告生成完成');
      }
    } else {
      const errorMsg = result.msg || '分析报告生成失败';
      showFailToast(errorMsg);
      console.error('Analysis report generation failed:', result);
    }
  } catch (error) {
    console.error('Generate analysis report error:', error);
    showFailToast('分析报告生成失败: ' + error.message);
  } finally {
    generatingReport.value = false;
  }
};

// 监听表格选择选项变化，切换到"使用现有表格"时重新加载表格列表
watch(tableOption, async (newValue) => {
  if (newValue === 'existing') {
    await loadTables();
  }
});

// 监听 API Key 变化，如果勾选了"记住登录状态"，则保存到 localStorage
watch(apiKey, (newValue) => {
  if (rememberApiKey.value) {
    saveApiKeyToStorage(newValue);
  }
});

// 监听"记住登录状态"勾选框变化
watch(rememberApiKey, (isChecked) => {
  if (isChecked) {
    // 勾选时，保存当前 API Key 到 localStorage
    if (apiKey.value && apiKey.value.trim()) {
      saveApiKeyToStorage(apiKey.value);
    }
  } else {
    // 取消勾选时，删除 localStorage 中的 API Key
    removeApiKeyFromStorage();
  }
});

// 表格事件监听器引用（用于清理）
let tableDeleteListener = null;
let tableAddListener = null;

// 初始化
onMounted(async () => {
  // 加载保存的API Key
  const savedApiKey = loadApiKeyFromStorage();
  if (savedApiKey) {
    apiKey.value = savedApiKey;
    rememberApiKey.value = true;
  }
  
  // 加载表格列表
  await loadTables();
  
  // 获取用户信息
  await getUserInfo();
  
  // 设置样式主题
  if (setStyleTheme) {
    setStyleTheme('amazon');
  }
  
  // 监听表格删除事件，自动刷新表格列表
  tableDeleteListener = bitable.base.onTableDelete((event) => {
    console.log('Table deleted event:', event);
    const deletedTableId = event?.data?.tableId || event?.tableId;
    
    // 如果删除的表格是当前选中的表格，清空选中状态
    if (selectedTableId.value && deletedTableId === selectedTableId.value) {
      selectedTableId.value = '';
      console.log('Deleted table was selected, clearing selection');
    }
    
    // 刷新表格列表
    loadTables();
  });
  
  // 监听表格添加事件，自动刷新表格列表
  tableAddListener = bitable.base.onTableAdd((event) => {
    console.log('Table added, refreshing table list');
    loadTables();
  });
});

// 组件卸载时清理事件监听器
onUnmounted(() => {
  if (tableDeleteListener) {
    // 注意：bitable SDK 可能没有提供明确的清理方法，这里只是标记
    tableDeleteListener = null;
  }
  if (tableAddListener) {
    tableAddListener = null;
  }
});
</script>


<template>
  <!-- 套餐选择页面 -->
  <MembershipPlan
    v-if="showMembershipPlan"
    :current-plan="currentPlan"
    :platform="selectedPlatform"
    @close="closeMembershipPlan"
    @purchase="handlePurchase"
  />
  
  <!-- 主表单页面 -->
  <div v-else class="form-container">
    <!-- 标题 -->
    <div class="header-card">
      <div class="header-title">{{ t('title') }}</div>
    </div>

    <div class="content-wrapper">
      <!-- 会员信息卡片 -->
      <div class="card membership-card">
        <div class="membership-header">
          <div class="info-block">
            <div class="info-label">{{ t('currentPlan') }}</div>
            <div class="info-value highlight">{{ membershipInfo.plan }}</div>
          </div>
          <div class="divider-vertical"></div>
          <div class="info-block">
            <div class="info-label">{{ t('availablePoints') }}</div>
            <div class="info-value highlight">{{ membershipInfo.totalRemainingPoints }}</div>
          </div>
        </div>
        
        <div class="membership-desc">{{ membershipInfo.desc }}</div>
        
        <div class="membership-actions">
          <el-button class="action-btn secondary-btn" @click="openUserGroup">
            {{ t('joinUserGroup') }}
          </el-button>
          <el-button class="action-btn primary-btn" @click="openMembershipPlan">
            {{ t('buyMembership') }}
          </el-button>
        </div>
      </div>

      <!-- API Key管理 -->
      <div class="card">
        <div class="form-row-center">
          <span class="inline-label">API Key</span>
          <el-input
            v-model="apiKey"
            :placeholder="t('apiKeyPlaceholder')"
            type="password"
            show-password
            class="inline-input"
          />
          <el-button class="inline-btn" type="primary" @click="getApiKey">
            {{ t('getApiKey') }}
          </el-button>
        </div>
        <div class="checkbox-row">
          <el-checkbox v-model="rememberApiKey" class="remember-checkbox">
            {{ t('rememberApiKey') }}
          </el-checkbox>
        </div>
      </div>

      <!-- 表格选择 -->
      <div class="card">
        <div class="form-item-vertical">
          <div class="form-label">{{ t('tableSelection') }}</div>
          <el-radio-group v-model="tableOption" class="custom-radio-group">
            <el-radio label="create" class="custom-radio">{{ t('createNewTable') }}</el-radio>
            <el-radio label="existing" class="custom-radio">{{ t('useExistingTable') }}</el-radio>
          </el-radio-group>
          
          <div v-if="tableOption === 'existing'" class="table-select-wrapper">
            <el-select
              v-model="selectedTableId"
              :placeholder="t('selectTablePlaceholder')"
              class="table-select"
            >
              <el-option
                v-for="table in tableMetaList"
                :key="table.value"
                :label="table.text"
                :value="table.value"
              />
            </el-select>
            
            <!-- 从表格加载数据按钮 -->
            <el-button
              type="primary"
              :loading="loadingTableData"
              :disabled="!selectedTableId || loadingTableData"
              class="load-table-data-btn"
              @click="loadProductsFromTable"
              style="margin-top: 12px; width: 100%;"
            >
              {{ loadingTableData ? '正在加载表格数据...' : '📊 从表格加载商品数据（用于生成分析报告）' }}
            </el-button>
          </div>
        </div>
      </div>

      <!-- 平台选择 Tabs -->
      <div class="card platform-card">
        <div class="platform-tabs-inner">
          <div 
            v-for="platform in PLATFORM_OPTIONS"
            :key="platform.value"
            :class="['platform-tab-item', { active: selectedPlatform === platform.value }]"
            @click="handlePlatformChange(platform.value)"
          >
            {{ platform.label }}
            <div class="active-bar" v-if="selectedPlatform === platform.value"></div>
          </div>
        </div>
      </div>

      <!-- 搜索表单 -->
      <div class="card">
        <div class="form-item-vertical">
          <div class="form-label">{{ t('keyword') }}</div>
          <el-input
            v-model="formData.keyword"
            :placeholder="t('keywordPlaceholder')"
            class="form-input large-input"
          />
        </div>

        <div class="form-row-split">
          <div class="form-item-half">
            <div class="form-label">{{ t('page') }}</div>
            <el-input-number
              v-model="formData.page"
              :min="1"
              :placeholder="t('pagePlaceholder')"
              class="form-input"
              controls-position="right"
            />
          </div>
          <div class="form-item-half">
            <div class="form-label">{{ t('extractRange') }}</div>
            <el-select
              v-model="formData.extractRange"
              :placeholder="t('extractRange')"
              class="form-input"
            >
              <el-option
                v-for="opt in EXTRACT_RANGE_OPTIONS"
                :key="opt.value"
                :label="opt.label"
                :value="opt.value"
              />
            </el-select>
          </div>
        </div>

        <!-- 高级选项（折叠面板，仅1688平台显示） -->
        <el-collapse v-if="selectedPlatform === '1688'" v-model="advancedOptionsCollapse" class="advanced-options-collapse">
          <el-collapse-item name="advanced" title="⚙️ 高级选项">
            <!-- 1688平台高级选项 -->
            <div class="form-item-vertical" style="margin-bottom: 12px;">
              <div class="form-label">开始价格</div>
              <el-input
                v-model="formData.startPrice"
                placeholder="请输入开始价格（可选）"
                class="form-input"
                type="number"
              />
            </div>
            
            <div class="form-item-vertical" style="margin-bottom: 12px;">
              <div class="form-label">结束价格</div>
              <el-input
                v-model="formData.endPrice"
                placeholder="请输入结束价格（可选）"
                class="form-input"
                type="number"
              />
            </div>
            
            <div class="form-item-vertical" style="margin-bottom: 12px;">
              <div class="form-label">是否仅显示折扣商品</div>
              <el-select
                v-model="formData.discountOnly"
                placeholder="请选择（可选）"
                class="form-input"
                clearable
              >
                <el-option label="是" value="yes" />
                <el-option label="否" value="no" />
              </el-select>
            </div>
            
            <!-- 1688平台特有选项 -->
            <div class="form-item-vertical" style="margin-bottom: 12px;">
              <div class="form-label">排序方式</div>
              <el-select
                v-model="formData.sort"
                placeholder="请选择排序方式（可选）"
                class="form-input"
                clearable
              >
                <el-option label="总价" value="bid" />
                <el-option label="总价（从大到小）" value="_bid" />
                <el-option label="销量（从大到小）" value="_sale" />
                <el-option label="信用（从大到小）" value="_credit" />
              </el-select>
              <div style="font-size: 12px; color: #999; margin-top: 4px;">
                说明：bid=总价，_bid=总价（从大到小），_sale=销量（从大到小），_credit=信用（从大到小）
              </div>
            </div>
            
            <!-- 过滤条件（多选） -->
            <div class="form-item-vertical" style="margin-bottom: 12px;">
              <div class="form-label">过滤条件</div>
              <el-checkbox-group v-model="formData.filterFiltId" class="filter-checkbox-group">
                <el-checkbox label="1">48小时发货</el-checkbox>
                <el-checkbox label="2">7+天包换</el-checkbox>
                <el-checkbox label="3">赠运费险</el-checkbox>
                <el-checkbox label="4">免费赊账</el-checkbox>
              </el-checkbox-group>
            </div>
            
            <!-- 优惠类型（多选） -->
            <div class="form-item-vertical" style="margin-bottom: 12px;">
              <div class="form-label">优惠类型</div>
              <el-checkbox-group v-model="formData.filterActivityType" class="filter-checkbox-group">
                <el-checkbox label="1">包邮</el-checkbox>
                <el-checkbox label="2">产地货源</el-checkbox>
                <el-checkbox label="3">伙拼</el-checkbox>
                <el-checkbox label="4">手机专享价</el-checkbox>
              </el-checkbox-group>
            </div>
            
            <!-- 地区 -->
            <div class="form-item-vertical" style="margin-bottom: 12px;">
              <div class="form-label">地区</div>
              <el-input
                v-model="formData.filterCity"
                placeholder="请输入地区（可选），例如：广州、上海"
                class="form-input"
              />
            </div>
            
            <!-- 起订量 -->
            <div class="form-item-vertical" style="margin-bottom: 12px;">
              <div class="form-label">起订量</div>
              <el-input
                v-model="formData.filterQuantityBegin"
                placeholder="请输入起订量（可选），例如：1000"
                class="form-input"
                type="number"
                :min="1"
              />
            </div>
          </el-collapse-item>
        </el-collapse>

        <!-- 提交按钮 -->
        <el-button
          type="primary"
          :loading="loading"
          @click="handleSubmit"
          class="submit-btn"
        >
          {{ loading ? t('loading') : t('submit') }}
        </el-button>
      </div>
      
      <!-- 生成分析报告按钮（独立卡片，有数据时显示） -->
      <div v-if="lastSearchResult" class="card action-card">
        <div class="report-button-info">
          <div class="info-text">
            <span v-if="lastSearchResult.source === 'table'">已从表格加载 {{ lastSearchResult.products.length }} 个商品</span>
            <span v-else>已搜索到 {{ lastSearchResult.products.length }} 个商品</span>
          </div>
          <div class="info-text" v-if="lastSearchResult.keyword">关键词：{{ lastSearchResult.keyword }}</div>
          <div class="info-text">可以生成 AI 分析报告和可视化图片</div>
        </div>
        <el-button
          type="primary"
          :loading="generatingReport"
          :disabled="generatingReport"
          class="submit-button generate-report-button"
          @click="generateAnalysisReport"
        >
          <span v-if="!generatingReport">🤖 生成分析报告（Gemini分析 + Nano生图）</span>
          <span v-else>正在生成分析报告，请稍候...</span>
        </el-button>
      </div>
      
      <!-- 分析报告结果展示 -->
      <div v-if="analysisReport" class="card analysis-report-card">
        <div class="report-header">
          <h3>分析报告</h3>
        </div>
        
        <!-- 分析总结文本 -->
        <div v-if="analysisReport.summary" class="report-summary">
          <div class="summary-title">AI分析总结</div>
          <div class="summary-content" v-html="formatMarkdown(analysisReport.summary)"></div>
        </div>
        
        <!-- 生成的图片 -->
        <div v-if="analysisReport.image_data && analysisReport.image_data.image_url" class="report-image">
          <div class="image-title">可视化报告图片</div>
          <div class="image-wrapper">
            <img :src="analysisReport.image_data.image_url" alt="分析报告图片" class="report-img" />
          </div>
          <el-button
            type="primary"
            size="small"
            @click="downloadImage(analysisReport.image_data.image_url)"
            class="download-button"
          >
            下载图片
          </el-button>
        </div>
      </div>
    </div>
  </div>
</template>


<style scoped>
/* 飞书侧边栏插件设计规范样式 - 亚马逊风格 */
.form-container {
  padding: 0;
  min-height: 100vh;
  background: #f5f6f7; /* 更接近小红书的灰色背景 */
  color: var(--style-text-primary);
  transition: background-color 0.3s ease, color 0.3s ease;
}

/* 标题样式（与套餐页面一致） */
.header-card {
  padding: 16px 12px;
  text-align: center;
  background: var(--style-gradient-main);
  color: #fff;
}

.header-title {
  font-size: 18px;
  font-weight: 600;
  line-height: 1.5;
  color: #fff;
}

.content-wrapper {
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 12px; /* 间距调整 */
}

/* 平台 Tab 样式 */
.platform-card {
  padding: 0;
  overflow: hidden;
}

.platform-tabs-inner {
  display: flex;
  background: #fff;
}

.platform-tab-item {
  flex: 1;
  text-align: center;
  padding: 12px 0;
  font-size: 15px;
  font-weight: 500;
  color: var(--style-text-secondary);
  cursor: pointer;
  position: relative;
  transition: all 0.3s;
}

.platform-tab-item.active {
  color: var(--style-color-accent); /* 选中时使用主题色 */
  font-weight: 600;
  background: var(--style-hover-bg); /* 轻微背景色 */
}

.active-bar {
  position: absolute;
  bottom: 0;
  left: 50%;
  transform: translateX(-50%);
  width: 24px;
  height: 3px;
  background: var(--style-color-accent);
  border-radius: 2px;
}

.card {
  background: #fff;
  border-radius: 12px; /* 更大的圆角 */
  padding: 16px 20px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05); /* 更轻柔的阴影 */
  border: none;
  transition: all 0.3s ease;
}

/* 会员卡片优化 */
.membership-card {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-bottom: 20px;
}

.membership-header {
  display: flex;
  align-items: center;
  justify-content: space-around; /* 分散对齐 */
  padding: 8px 0;
}

.info-block {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.divider-vertical {
  width: 1px;
  height: 32px;
  background-color: #eee;
}

.info-label {
  font-size: 12px;
  color: #999;
}

.info-value.highlight {
  font-size: 24px; /* 更大的数字 */
  font-family: DINAlternate-Bold, "Helvetica Neue", Helvetica, Arial, sans-serif;
  color: var(--style-color-accent);
}

.membership-desc {
  font-size: 12px;
  color: #999;
  text-align: center;
  background: #f9f9f9;
  padding: 8px;
  border-radius: 4px;
}

.membership-actions {
  display: flex;
  gap: 16px;
  margin-top: 4px;
}

.submit-btn {
  width: 100%;
  height: 48px; /* 增加高度 */
  margin-top: 16px;
  background: var(--style-color-accent);
  color: #ffffff;
  font-size: 16px;
  font-weight: 600;
  border: none;
  border-radius: 8px;
  transition: all 0.3s ease;
  box-shadow: 0 4px 12px rgba(255, 153, 0, 0.2);
}

.submit-btn:hover {
  background: var(--style-color-accent);
  opacity: 0.95;
  transform: translateY(-1px);
  box-shadow: 0 6px 16px rgba(255, 153, 0, 0.3);
}

.submit-btn:active {
  transform: translateY(0);
  box-shadow: 0 2px 6px rgba(255, 153, 0, 0.2);
}

/* API Key 样式优化 */
.form-row-center {
  display: flex;
  align-items: center;
  gap: 12px;
}

.inline-label {
  font-size: 14px;
  font-weight: 500;
  color: var(--style-text-primary);
  white-space: nowrap;
}

.inline-input {
  flex: 1;
}

.inline-btn {
  height: 32px;
  padding: 0 16px;
  font-size: 13px;
  border-radius: 16px; /* 圆角按钮 */
  background: rgba(255, 153, 0, 0.1);
  color: #333333; /* 文本颜色改为黑色 */
  border: none;
  box-shadow: none;
}

.inline-btn:hover {
  background: rgba(255, 153, 0, 0.2);
  color: #000000; /* 悬停时颜色更深 */
}

.checkbox-row {
  margin-top: 8px;
  padding-left: 60px; /* 对齐输入框 */
}

/* 表格选择优化 */
.custom-radio-group {
  display: flex;
  gap: 24px;
  margin-top: 8px;
}

.custom-radio {
  margin-right: 0 !important;
}

.table-select-wrapper {
  margin-top: 12px;
  padding: 12px;
  background: #f9f9f9;
  border-radius: 8px;
}

/* 搜索表单布局优化 */
.large-input :deep(.el-input__wrapper) {
  padding: 4px 12px;
}

.form-row-split {
  display: flex;
  gap: 16px;
  margin-bottom: 16px;
}

.form-item-half {
  flex: 1;
}

/* 覆盖 Element Plus 样式 */
:deep(.el-input__wrapper) {
  box-shadow: none !important;
  background: #f5f6f7;
  border-radius: 8px;
}

:deep(.el-input__wrapper:hover), :deep(.el-input__wrapper.is-focus) {
  background: #fff;
  box-shadow: 0 0 0 1px var(--style-color-accent) !important;
}

:deep(.el-select .el-input__wrapper) {
  box-shadow: none !important;
  background: #f5f6f7;
}

:deep(.el-button--primary) {
  background: var(--style-gradient-main);
  border: none;
}

:deep(.el-radio) {
  color: var(--style-text-primary);
}

:deep(.el-radio__input.is-checked .el-radio__inner) {
  background-color: var(--style-color-accent);
  border-color: var(--style-color-accent);
}

:deep(.el-radio__input.is-checked + .el-radio__label) {
  color: var(--style-color-accent);
}

:deep(.el-checkbox) {
  color: var(--style-text-primary);
}

:deep(.el-checkbox__input.is-checked .el-checkbox__inner) {
  background-color: var(--style-color-accent);
  border-color: var(--style-color-accent);
}

:deep(.el-checkbox__input.is-checked + .el-checkbox__label) {
  color: var(--style-text-primary);
}

:deep(.el-input-number) {
  width: 100%;
}

:deep(.el-input-number .el-input__wrapper) {
  width: 100%;
}

:deep(.el-input-number .el-input__inner) {
  text-align: left;
}

/* 下拉菜单样式 */
:deep(.el-select-dropdown) {
  background-color: var(--style-bg-primary) !important;
  border: 1px solid var(--style-border) !important;
  box-shadow: var(--style-card-shadow) !important;
  border-radius: 8px;
}

:deep(.el-select-dropdown__item) {
  color: var(--style-text-primary) !important;
}

:deep(.el-select-dropdown__item:hover) {
  background-color: var(--style-hover-bg) !important;
}

:deep(.el-select-dropdown__item.selected) {
  color: var(--style-color-accent) !important;
  background-color: var(--style-hover-bg) !important;
}

/* 消息提示样式 */
:deep(.el-message) {
  background-color: var(--style-bg-content) !important;
  border-color: var(--style-border) !important;
}

:deep(.el-message__content) {
  color: var(--style-text-primary) !important;
}

/* 分析报告样式 */
.analysis-report-card {
  margin-top: 16px;
}

.report-header {
  margin-bottom: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--style-border);
}

.report-header h3 {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: var(--style-text-primary);
}

.report-summary {
  margin-bottom: 24px;
}

.summary-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--style-text-primary);
  margin-bottom: 12px;
}

.summary-content {
  padding: 16px;
  background: var(--style-bg-content);
  border-radius: 8px;
  line-height: 1.6;
  color: var(--style-text-primary);
  max-height: 500px;
  overflow-y: auto;
}

.summary-content h1 {
  font-size: 20px;
  margin: 16px 0 8px 0;
  color: var(--style-text-primary);
}

.summary-content h2 {
  font-size: 18px;
  margin: 14px 0 6px 0;
  color: var(--style-text-primary);
}

.summary-content h3 {
  font-size: 16px;
  margin: 12px 0 4px 0;
  color: var(--style-text-primary);
}

.summary-content strong {
  font-weight: 600;
  color: var(--style-text-primary);
}

.report-image {
  margin-top: 24px;
}

.image-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--style-text-primary);
  margin-bottom: 12px;
}

.image-wrapper {
  margin-bottom: 12px;
  text-align: center;
  background: var(--style-bg-content);
  border-radius: 8px;
  padding: 16px;
}

.report-img {
  max-width: 100%;
  height: auto;
  border-radius: 4px;
  box-shadow: var(--style-card-shadow);
}

.download-button {
  width: 100%;
}

.generate-report-btn {
  width: 100%;
}

/* 生成分析报告按钮区域样式 */
.report-button-info {
  margin-bottom: 16px;
  padding: 12px;
  background: var(--style-bg-content);
  border-radius: 8px;
  text-align: center;
}

.report-button-info .info-text {
  font-size: 14px;
  color: var(--style-text-secondary);
  line-height: 1.6;
  margin: 4px 0;
}

.report-button-info .info-text:first-child {
  color: var(--style-color-accent);
  font-weight: 600;
}

.generate-report-button {
  width: 100%;
  font-size: 15px;
  font-weight: 600;
}

/* 高级选项折叠面板样式 */
.advanced-options-collapse {
  margin-top: 16px;
}

:deep(.el-collapse-item__header) {
  font-size: 14px;
  font-weight: 500;
  color: var(--style-text-primary);
  padding: 12px 0;
}

:deep(.el-collapse-item__wrap) {
  padding-top: 8px;
}

:deep(.el-collapse-item__content) {
  padding-bottom: 8px;
}

:deep(.el-collapse-item__header:hover) {
  color: var(--style-color-accent);
}

:deep(.el-collapse-item__header.is-active) {
  color: var(--style-color-accent);
}

/* 过滤条件复选框组样式 */
.filter-checkbox-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.filter-checkbox-group :deep(.el-checkbox) {
  margin-right: 0;
  margin-bottom: 0;
  padding: 4px 0;
}

.filter-checkbox-group :deep(.el-checkbox__label) {
  font-size: 14px;
  color: var(--style-text-primary);
}

.filter-checkbox-group :deep(.el-checkbox__input.is-checked .el-checkbox__inner) {
  background-color: var(--style-color-accent);
  border-color: var(--style-color-accent);
}

.filter-checkbox-group :deep(.el-checkbox__input.is-checked + .el-checkbox__label) {
  color: var(--style-color-accent);
}
</style>



