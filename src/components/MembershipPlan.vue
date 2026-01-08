<template>
  <div class="membership-plan-container">
    <!-- 头部 -->
    <div class="plan-header">
      <div class="header-left" @click="handleBack">
        <span class="back-icon">←</span>
        <span class="back-text">返回</span>
      </div>
      <div class="header-center">
        <div class="header-title">跨境电商关键词查询套餐</div>
      </div>
    </div>

    <!-- 加载状态 -->
      <!-- 加载状态 -->
      <div v-if="loading" class="loading-container">
        <el-skeleton :rows="5" animated />
      </div>

      <!-- 套餐卡片列表 -->
      <div class="plans-container" v-else>
        <div
          v-for="plan in paidPlans"
          :key="plan.code"
          :class="['plan-card', { 'selected': selectedPlanCode === plan.code }]"
          @click="selectPlan(plan)"
        >
          <div class="plan-title">{{ plan.name }}</div>
          
          <!-- 功能列表 -->
          <div class="plan-features">
            <div
              v-for="(benefit, index) in getFilteredBenefits(plan.benefits)"
              :key="index"
              class="feature-item"
            >
              <span :class="['feature-icon', benefit.status === 1 ? 'check' : 'cross']">
                {{ benefit.status === 1 ? '✓' : '✗' }}
              </span>
              <span class="feature-text" v-html="formatBenefitText(benefit.description, plan.monthly_smart_points)"></span>
            </div>
          </div>

          <!-- 适合人群 -->
          <div class="plan-suitable" v-if="plan.suitable_for">
            {{ plan.suitable_for }}
          </div>

          <!-- 价格信息 -->
          <div class="plan-price">
            <span v-if="plan.original_price" class="original-price">
              原价:{{ formatPrice(plan.original_price) }}{{ getPriceUnit(plan) }}
            </span>
            <div v-if="plan.price" class="current-price">
              <span class="price-amount highlight-red">
                {{ formatPrice(plan.price) }}{{ getPriceUnit(plan) }}
              </span>
              <span v-if="shouldShowSpecialOffer(plan)" class="price-tag">限时特惠</span>
            </div>
            <span v-else class="price-amount">免费</span>
          </div>

          <!-- 操作按钮 -->
          <el-button
            class="plan-button"
            type="primary"
            :disabled="isCurrentPlan(plan) || creatingOrder"
            :loading="creatingOrder && selectedPlanCode === plan.code"
            @click.stop="handlePurchase(plan)"
          >
            {{ creatingOrder && selectedPlanCode === plan.code ? '创建订单中...' : getButtonText(plan) }}
          </el-button>
        </div>
      </div>

    <!-- 支付二维码弹窗 -->
    <PaymentQRCode
      v-model="showPaymentQR"
      :order-info="orderInfo"
      @payment-success="handlePaymentSuccess"
      @close="handleClosePaymentQR"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { ElMessage } from 'element-plus';
import { bitable } from '@lark-base-open/js-sdk';
import { API_CONFIG, API_ENDPOINTS, SERVICE_CODE } from '../config.js';
import PaymentQRCode from './PaymentQRCode.vue';

const props = defineProps({
  currentPlan: {
    type: String,
    default: 'free',
  },
  platform: {
    type: String,
    default: 'amazon',
  },
});

const emit = defineEmits(['close', 'purchase']);

const loading = ref(false);
const plans = ref([]);
const showPaymentQR = ref(false);
const orderInfo = ref({});
const creatingOrder = ref(false);
const selectedPlanCode = ref('');

// 过滤掉免费版，只显示付费套餐
const paidPlans = computed(() => {
  return plans.value.filter(plan => !plan.is_free);
});

// 选择套餐
const selectPlan = (plan) => {
  selectedPlanCode.value = plan.code;
};

// 获取套餐列表
const fetchPlans = async () => {
  loading.value = true;
  try {
    const url = `${API_CONFIG.BASE_URL}${API_ENDPOINTS.getPricingPlans(SERVICE_CODE)}`;
    
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    const result = await response.json();
    
    if (result.code === 0 && result.data) {
      plans.value = result.data;
    } else {
      ElMessage.error(result.msg || '获取套餐列表失败');
    }
  } catch (error) {
    console.error('获取套餐列表失败:', error);
    ElMessage.error('获取套餐列表失败，请稍后重试');
  } finally {
    loading.value = false;
  }
};

// 格式化价格
const formatPrice = (price) => {
  if (!price) return '0';
  return parseFloat(price).toFixed(0);
};

// 获取价格单位
const getPriceUnit = (plan) => {
  if (!plan) return '';
  
  // 对于180天（6个月）的套餐，只显示"元"，不加时间单位
  // 因为套餐描述中已经说明了是180天（约半年）
  if (plan.duration_months === 6) {
    return '元';
  }
  
  // 其他套餐根据 payment_type 判断
  const paymentType = plan.payment_type;
  if (!paymentType) return '';
  return paymentType === 'annual' ? '元/年' : '元/季';
};

// 过滤掉包含"不支持定时同步"的benefit项
const getFilteredBenefits = (benefits) => {
  if (!benefits || !Array.isArray(benefits)) return [];
  return benefits.filter(benefit => {
    if (!benefit.description) return true;
    return !benefit.description.includes('不支持定时同步');
  });
};

// 判断是否显示"限时特惠"标签
const shouldShowSpecialOffer = (plan) => {
  if (!plan.price) return false;
  const price = parseFloat(plan.price);
  const paymentType = plan.payment_type;
  
  // 可以根据实际需求调整
  if (paymentType !== 'annual' && price === 100) {
    return true;
  }
  
  return false;
};

// 格式化功能描述文本（高亮数字）
const formatBenefitText = (text, monthlyPoints) => {
  if (!text) return '';
  return text.replace(/(\d+)/g, '<span class="highlight-red">$1</span>');
};

// 判断是否为当前套餐
const isCurrentPlan = (plan) => {
  if (plan.is_free && props.currentPlan === 'free') {
    return true;
  }
  return false;
};

// 获取按钮文本
const getButtonText = (plan) => {
  if (plan.is_free) {
    return isCurrentPlan(plan) ? '当前版本' : '免费';
  }
  return isCurrentPlan(plan) ? '当前版本' : '立即购买';
};

const handleBack = () => {
  emit('close');
};

// 创建订单
const createOrder = async (plan) => {
  if (!plan.plan_id || !plan.service_id) {
    ElMessage.error('套餐信息不完整，无法创建订单');
    return;
  }

  creatingOrder.value = true;
  try {
    const feishuUserId = await bitable.bridge.getBaseUserId();
    
    const response = await fetch(`${API_CONFIG.BASE_URL}${API_ENDPOINTS.createOrder()}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Feishu-User-ID': feishuUserId,
      },
      body: JSON.stringify({
        service_id: plan.service_id,
        pricing_plan_id: plan.plan_id,
        payment_method: 'alipay',
      }),
    });

    const result = await response.json();
    
    if (result.code === 0 && result.data) {
      console.log('订单创建成功，订单信息:', result.data);
      orderInfo.value = result.data;
      showPaymentQR.value = true;
      ElMessage.success('订单创建成功，请扫码支付');
    } else {
      console.error('创建订单失败:', result);
      ElMessage.error(result.msg || '创建订单失败，请稍后重试');
    }
  } catch (error) {
    console.error('创建订单失败:', error);
    ElMessage.error('创建订单失败，请稍后重试');
  } finally {
    creatingOrder.value = false;
  }
};

const handlePurchase = (plan) => {
  if (plan.is_free) {
    return;
  }
  selectPlan(plan); // 确保点击购买也选中该套餐
  createOrder(plan);
};

// 支付成功回调
const handlePaymentSuccess = (order) => {
  emit('purchase', order);
  ElMessage.success('支付成功！');
};

// 关闭支付二维码页面
const handleClosePaymentQR = () => {
  showPaymentQR.value = false;
  orderInfo.value = {};
};

onMounted(() => {
  fetchPlans();
});
</script>

<style scoped>
.membership-plan-container {
  width: 100%;
  min-height: 100vh;
  background: var(--style-bg-primary);
  color: var(--style-text-primary);
  overflow-y: auto;
  display: flex;
  flex-direction: column;
}

.plan-header {
  display: flex;
  align-items: center;
  padding: 16px 12px;
  background: var(--style-gradient-main);
  color: #fff;
  position: sticky;
  top: 0;
  z-index: 100;
  flex-shrink: 0;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 4px;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 4px;
  transition: background-color 0.2s;
}

.header-left:hover {
  background-color: rgba(255, 255, 255, 0.1);
}

.back-icon {
  font-size: 18px;
}

.back-text {
  font-size: 14px;
}

.header-center {
  flex: 1;
  text-align: center;
  padding-right: 60px;
}

.header-title {
  font-size: 18px;
  font-weight: 600;
  line-height: 1.5;
}

.header-subtitle {
  font-size: 12px;
  opacity: 0.9;
  margin-top: 2px;
}

.loading-container {
  padding: 20px 12px;
}

.plans-container {
  padding: 16px 12px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  flex: 1;
}

.plan-card {
  background: var(--style-bg-content);
  border-radius: 8px;
  padding: 20px;
  box-shadow: var(--style-card-shadow);
  border: 1px solid var(--style-border);
  transition: all 0.3s ease;
  cursor: pointer;
  display: flex;
  flex-direction: column;
}

.plan-card:hover {
  border-color: var(--style-color-accent);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.plan-card.selected {
  border: 2px solid var(--style-color-accent);
  background-color: rgba(var(--style-color-accent-rgb), 0.02);
}

.plan-title {
  font-size: 18px;
  font-weight: 600;
  color: var(--style-text-primary);
  margin-bottom: 16px;
}

.plan-features {
  margin-bottom: 16px;
  flex: 1;
}

.feature-item {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-bottom: 12px;
  font-size: 14px;
  color: var(--style-text-primary);
}

.feature-icon {
  flex-shrink: 0;
  width: 20px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  font-size: 12px;
  font-weight: bold;
}

.feature-icon.check {
  background-color: #67c23a;
  color: #fff;
}

.feature-icon.cross {
  background-color: #f56c6c;
  color: #fff;
}

.feature-text {
  flex: 1;
  line-height: 1.5;
}

.highlight-red {
  color: var(--style-color-accent);
  font-weight: 600;
}

.plan-suitable {
  font-size: 13px;
  color: var(--style-text-secondary);
  margin-bottom: 16px;
  padding: 8px 12px;
  background: var(--style-bg-primary);
  border-radius: 4px;
}

.plan-price {
  margin-bottom: 20px;
}

.original-price {
  font-size: 14px;
  color: var(--style-text-secondary);
  text-decoration: line-through;
  margin-right: 8px;
}

.current-price {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
}

.price-amount {
  font-size: 24px;
  font-weight: 700;
  color: var(--style-color-accent);
}

.price-tag {
  font-size: 12px;
  padding: 2px 8px;
  background: var(--style-color-accent);
  color: #fff;
  border-radius: 4px;
}

.plan-button {
  width: 100% !important;
  height: 44px !important;
  font-size: 16px !important;
  font-weight: 600 !important;
  border-radius: 8px !important;
  margin-top: auto;
  /* 强制使用主题色背景，覆盖可能被修改的 type="primary" 样式 */
  background-color: var(--style-color-accent) !important;
  border-color: var(--style-color-accent) !important;
  color: #fff !important;
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
}

.plan-button:disabled {
  background-color: #ccc !important;
  border-color: #ccc !important;
  cursor: not-allowed;
}
</style>

