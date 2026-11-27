import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { PaystackKeyError, assignPlatformKey, getOrgPaystackSecret, listOrgPaystackSecrets, revokePlatformKey, saveOrgPaystackKeys } from "../_shared/paystackKeys.ts";
import { sumMRR } from "../_shared/mrr.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const PLATFORM_FEE_PER_TRANSACTION = 1500; // ₦1,500 flat fee per transaction

type SuperadminDepartment = 'auditor' | 'it_admin' | 'marketing';

const ACTION_DEPARTMENTS: Record<string, SuperadminDepartment[]> = {
  get_platform_stats: ['auditor', 'it_admin', 'marketing'],
  get_all_organizations: ['auditor', 'it_admin'],
  get_organization_details: ['auditor', 'it_admin'],
  get_organization_payments: ['auditor', 'it_admin'],
  get_organization_analytics: ['auditor'],
  get_payout_requests: ['auditor'],
  approve_payout: ['auditor'],
  reject_payout: ['auditor'],
  complete_payout: ['auditor'],
  get_eligible_payouts: ['auditor'],
  get_audit_logs: ['auditor'],
  send_email: ['marketing'],
  update_api_keys: ['it_admin'],
  assign_platform_key: ['it_admin'],
  revoke_platform_key: ['it_admin'],
  set_processing_cap: ['it_admin'],
};

const FULL_SUPERADMIN_ACTIONS = new Set([
  'suspend_organization', 'restore_organization', 'approve_deletion', 'reject_deletion',
  'get_deletion_requests', 'get_defaulted_subscribers', 'mark_payment_resolved',
  'get_suspension_appeals', 'approve_appeal', 'reject_appeal',
  'list_team_members', 'assign_department_role', 'remove_department_role',
]);

async function getUserAccess(supabase: any, userId: string) {
  const [{ data: roleData }, { data: deptData }] = await Promise.all([
    supabase.from('user_roles').select('role').eq('user_id', userId).eq('role', 'superadmin').maybeSingle(),
    supabase.from('superadmin_role_assignments').select('department').eq('user_id', userId),
  ]);

  const isSuperadmin = !!roleData;
  const departments: SuperadminDepartment[] = (deptData || []).map((d: any) => d.department);
  const hasPanelAccess = isSuperadmin || departments.length > 0;

  return { isSuperadmin, departments, hasPanelAccess };
}

function canPerformAction(action: string, isSuperadmin: boolean, departments: SuperadminDepartment[]): boolean {
  if (isSuperadmin) return true;
  if (FULL_SUPERADMIN_ACTIONS.has(action)) return false;
  const allowed = ACTION_DEPARTMENTS[action];
  if (!allowed) return false;
  return departments.some((d) => allowed.includes(d));
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get auth user
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'No authorization header' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Check superadmin panel access (full superadmin or delegated department)
    const access = await getUserAccess(supabase, user.id);

    if (!access.hasPanelAccess) {
      return new Response(JSON.stringify({ error: 'Access denied. Superadmin panel access required.' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { action, ...params } = await req.json();

    if (!canPerformAction(action, access.isSuperadmin, access.departments)) {
      return new Response(JSON.stringify({ error: 'Access denied. You do not have permission for this action.' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Never write keys to the function logs
    const { secret_key: _secret, public_key: _public, ...loggableParams } = params;
    console.log(`Superadmin action: ${action}`, loggableParams);

    let result;

    switch (action) {
      case 'get_all_organizations':
        result = await getAllOrganizations(supabase);
        break;
      
      case 'get_organization_details':
        result = await getOrganizationDetails(supabase, params.org_id, params.data_source);
        break;
      
      case 'get_organization_analytics':
        result = await getOrganizationAnalytics(supabase, params.org_id, params.data_source);
        break;
      
      case 'suspend_organization':
        result = await suspendOrganization(supabase, user.id, params.org_id, params.reason);
        break;
      
      case 'restore_organization':
        result = await restoreOrganization(supabase, user.id, params.org_id);
        break;
      
      case 'approve_deletion':
        result = await approveDeletion(supabase, user.id, params.request_id);
        break;
      
      case 'reject_deletion':
        result = await rejectDeletion(supabase, user.id, params.request_id);
        break;
      
      case 'approve_payout':
        result = await approvePayout(supabase, user.id, params.request_id);
        break;
      
      case 'reject_payout':
        result = await rejectPayout(supabase, user.id, params.request_id, params.reason);
        break;
      
      case 'complete_payout':
        result = await completePayout(supabase, user.id, params.request_id);
        break;
      
      case 'get_payout_requests':
        result = await getPayoutRequests(supabase, params.status);
        break;
      
      case 'get_deletion_requests':
        result = await getDeletionRequests(supabase, params.status);
        break;
      
      case 'get_audit_logs':
        result = await getAuditLogs(supabase, params.entity_type, params.entity_id, params.limit);
        break;
      
      case 'get_platform_stats':
        result = await getPlatformStats(supabase, params.data_source);
        break;
      
      case 'get_defaulted_subscribers':
        result = await getDefaultedSubscribers(supabase, params.org_id);
        break;
      
      case 'mark_payment_resolved':
        result = await markPaymentResolved(supabase, user.id, params.subscriber_id);
        break;

      case 'get_suspension_appeals':
        result = await getSuspensionAppeals(supabase, params.status);
        break;

      case 'approve_appeal':
        result = await approveAppeal(supabase, user.id, params.appeal_id, params.admin_notes);
        break;

      case 'reject_appeal':
        result = await rejectAppeal(supabase, user.id, params.appeal_id, params.admin_notes);
        break;

      case 'get_eligible_payouts':
        result = await getEligiblePayouts(supabase);
        break;

      case 'send_email':
        result = await sendEmail(supabase, user.id, params);
        break;

      case 'update_api_keys':
        result = await updateApiKeys(supabase, user.id, params.org_id, params.public_key, params.secret_key);
        break;

      case 'get_organization_payments':
        result = await getOrganizationPayments(supabase, params.org_id);
        break;

      case 'assign_platform_key':
        result = await assignPlatformKeyAction(supabase, user.id, params.org_id);
        break;

      case 'set_processing_cap':
        result = await setProcessingCap(supabase, user.id, params.org_id, params.cap);
        break;

      case 'revoke_platform_key':
        result = await revokePlatformKeyAction(supabase, user.id, params.org_id, params.reason);
        break;

      case 'list_team_members':
        result = await listTeamMembers(supabase);
        break;

      case 'assign_department_role':
        result = await assignDepartmentRole(supabase, user.id, params.email, params.department);
        break;

      case 'remove_department_role':
        result = await removeDepartmentRole(supabase, user.id, params.user_id, params.department);
        break;

      default:
        return new Response(JSON.stringify({ error: 'Unknown action' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
    }

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error: any) {
    console.error('Superadmin error:', error?.message || error);
    return new Response(JSON.stringify({ error: error?.message || 'Internal server error' }), {
      status: error instanceof PaystackKeyError ? 400 : 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

// Helper function to fetch Paystack data for an organization
async function fetchPaystackData(paystackKey: string) {
  let subscriptions: any[] = [];
  let transactions: any[] = [];

  try {
    // Fetch subscriptions
    const subsResponse = await fetch('https://api.paystack.co/subscription?perPage=1000', {
      headers: {
        'Authorization': `Bearer ${paystackKey}`,
        'Content-Type': 'application/json',
      },
    });
    if (subsResponse.ok) {
      const subsData = await subsResponse.json();
      subscriptions = subsData.data || [];
    }

    // Fetch transactions
    const txResponse = await fetch('https://api.paystack.co/transaction?status=success&perPage=1000', {
      headers: {
        'Authorization': `Bearer ${paystackKey}`,
        'Content-Type': 'application/json',
      },
    });
    if (txResponse.ok) {
      const txData = await txResponse.json();
      transactions = txData.data || [];
    }
  } catch (error) {
    console.error('Error fetching Paystack data:', error);
  }

  return { subscriptions, transactions };
}

// Calculate MRR from subscriptions - normalize all intervals to monthly
/** Active subscriptions at their monthly equivalent; same rule as the organisation's own analytics */
function calculateMRR(subscriptions: any[]) {
  return sumMRR(
    subscriptions
      .filter((s) => s.status === 'active')
      .map((s) => ({ price: (s.amount || 0) / 100, interval: s.plan?.interval })),
  );
}

async function getAllOrganizations(supabase: any) {
  const { data: organizations, error } = await supabase
    .from('organizations')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) throw error;

  // Get plan counts for each organization
  const { data: allPlans } = await supabase
    .from('subscription_plans')
    .select('org_id, is_active');

  const planCountByOrg: { [key: string]: number } = {};
  const activePlanCountByOrg: { [key: string]: number } = {};
  
  (allPlans || []).forEach((plan: any) => {
    planCountByOrg[plan.org_id] = (planCountByOrg[plan.org_id] || 0) + 1;
    if (plan.is_active) {
      activePlanCountByOrg[plan.org_id] = (activePlanCountByOrg[plan.org_id] || 0) + 1;
    }
  });

  // Keys stay server-side: looked up here, used for Paystack calls, never returned
  const secrets = await listOrgPaystackSecrets();

  // Money Recurra has processed per org, for the processing cap
  const { data: volumes } = await supabase.rpc('org_processed_volumes');
  const processedByOrg = new Map<string, number>(((volumes as any[]) || []).map((v: any) => [v.org_id, Number(v.processed) || 0]));

  // Get detailed stats for each org from Paystack
  const orgsWithStats = await Promise.all(organizations.map(async (org: any) => {
    const orgSecret = secrets.get(org.id);
    let activeSubscribers = 0;
    let totalSubscribers = 0;
    let totalRevenue = 0;
    let transactionCount = 0;
    let mrr = 0;
    let defaultedSubscribers = 0;

    // Check if org has connected their own Paystack keys
    const paystackConnected = !!(orgSecret && org.paystack_public_key);

    if (orgSecret) {
      const { subscriptions, transactions } = await fetchPaystackData(orgSecret);
      
      totalSubscribers = subscriptions.length;
      activeSubscribers = subscriptions.filter((s: any) => s.status === 'active').length;
      defaultedSubscribers = subscriptions.filter((s: any) => 
        ['attention', 'non-renewing', 'cancelled'].includes(s.status)
      ).length;
      
      totalRevenue = transactions.reduce((sum: number, t: any) => sum + (t.amount || 0), 0) / 100;
      transactionCount = transactions.length;
      mrr = calculateMRR(subscriptions);
    }

    return {
      ...org,
      paystack_connected: paystackConnected,
      processed_volume: processedByOrg.get(org.id) ?? 0,
      total_plans: planCountByOrg[org.id] || 0,
      active_plans: activePlanCountByOrg[org.id] || 0,
      active_subscribers: activeSubscribers,
      total_subscribers: totalSubscribers,
      total_revenue: totalRevenue,
      transaction_count: transactionCount,
      mrr: mrr,
      arr: mrr * 12,
      defaulted_subscribers: defaultedSubscribers,
    };
  }));

  return { organizations: orgsWithStats };
}

async function getOrganizationDetails(supabase: any, orgId: string, dataSource: string = 'paystack') {
  const { data: org, error } = await supabase
    .from('organizations')
    .select('*')
    .eq('id', orgId)
    .single();

  if (error) throw error;

  // Get plans
  const { data: plans } = await supabase
    .from('subscription_plans')
    .select('*')
    .eq('org_id', orgId);

  // Get local subscribers
  const planIds = plans?.map((p: any) => p.id) || [];
  let localSubscribers: any[] = [];
  
  if (planIds.length > 0) {
    const { data } = await supabase
      .from('subscribers')
      .select('*, subscription_plans(name, price, interval)')
      .in('plan_id', planIds);
    localSubscribers = data || [];
  }

  // Get live Paystack data if available
  let liveSubscribers: any[] = [];
  let liveTransactions: any[] = [];
  
  const orgSecret = dataSource !== 'local' ? await getOrgPaystackSecret(orgId) : null;
  if (orgSecret) {
    const { subscriptions, transactions } = await fetchPaystackData(orgSecret);
    liveSubscribers = subscriptions;
    liveTransactions = transactions;
  }

  // Get payout requests
  const { data: payoutRequests } = await supabase
    .from('payout_requests')
    .select('*')
    .eq('org_id', orgId)
    .order('created_at', { ascending: false });

  // Get deletion requests
  const { data: deletionRequests } = await supabase
    .from('deletion_requests')
    .select('*')
    .eq('org_id', orgId)
    .order('created_at', { ascending: false });

  const { data: processedVolume } = await supabase.rpc('org_processed_volume', { p_org_id: orgId });

  return {
    organization: { ...org, processed_volume: Number(processedVolume) || 0 },
    plans: plans || [],
    subscribers: localSubscribers,
    live_subscribers: liveSubscribers,
    live_transactions: liveTransactions,
    payout_requests: payoutRequests || [],
    deletion_requests: deletionRequests || [],
  };
}

async function getOrganizationAnalytics(supabase: any, orgId: string, dataSource: string = 'paystack') {
  const orgSecret = await getOrgPaystackSecret(orgId);

  const { data: plans } = await supabase
    .from('subscription_plans')
    .select('*')
    .eq('org_id', orgId);

  if (!orgSecret || dataSource === 'local') {
    // Fallback to local data
    return getLocalOrganizationAnalytics(supabase, orgId, plans || []);
  }

  // Fetch live data from Paystack
  const { subscriptions, transactions } = await fetchPaystackData(orgSecret);

  const activeSubscribers = subscriptions.filter((s: any) => s.status === 'active');
  const defaultedSubscribers = subscriptions.filter((s: any) => 
    ['attention', 'non-renewing'].includes(s.status)
  );
  const churnedSubscribers = subscriptions.filter((s: any) => 
    ['cancelled', 'canceled', 'expired'].includes(s.status)
  );

  const totalRevenue = transactions.reduce((sum: number, t: any) => sum + (t.amount || 0), 0) / 100;
  const transactionCount = transactions.length;
  const platformFee = transactionCount * PLATFORM_FEE_PER_TRANSACTION;
  const recurringRevenue = Math.max(0, totalRevenue - platformFee);

  const mrr = calculateMRR(subscriptions);
  const arr = mrr * 12;

  // Monthly revenue trend (last 12 months)
  const monthlyRevenue: { [key: string]: { revenue: number; transactions: number } } = {};
  const now = new Date();
  for (let i = 11; i >= 0; i--) {
    const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = date.toISOString().slice(0, 7);
    monthlyRevenue[key] = { revenue: 0, transactions: 0 };
  }

  transactions.forEach((t: any) => {
    const date = new Date(t.paid_at || t.created_at);
    const key = date.toISOString().slice(0, 7);
    if (monthlyRevenue.hasOwnProperty(key)) {
      monthlyRevenue[key].revenue += (t.amount || 0) / 100;
      monthlyRevenue[key].transactions += 1;
    }
  });

  const monthlyRevenueTrend = Object.entries(monthlyRevenue).map(([month, data]) => ({
    month: new Date(month + '-01').toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
    revenue: data.revenue,
    platform_fee: data.transactions * PLATFORM_FEE_PER_TRANSACTION,
    net_revenue: Math.max(0, data.revenue - (data.transactions * PLATFORM_FEE_PER_TRANSACTION)),
  }));

  // Subscriber growth over time
  const subscriberGrowth: { [key: string]: number } = {};
  for (let i = 11; i >= 0; i--) {
    const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = date.toISOString().slice(0, 7);
    subscriberGrowth[key] = 0;
  }

  subscriptions.forEach((s: any) => {
    const date = new Date(s.createdAt || s.created_at);
    const key = date.toISOString().slice(0, 7);
    if (subscriberGrowth.hasOwnProperty(key)) {
      subscriberGrowth[key] += 1;
    }
  });

  const subscriberGrowthTrend = Object.entries(subscriberGrowth).map(([month, count]) => ({
    month: new Date(month + '-01').toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
    subscribers: count,
  }));

  // Plan distribution
  const planCounts: { [key: string]: number } = {};
  activeSubscribers.forEach((s: any) => {
    const planName = s.plan?.name || 'Unknown';
    planCounts[planName] = (planCounts[planName] || 0) + 1;
  });

  const totalActive = activeSubscribers.length;
  const planDistribution = Object.entries(planCounts).map(([name, count]) => ({
    name,
    count,
    percentage: totalActive > 0 ? Math.round((count / totalActive) * 100) : 0,
  }));

  // Revenue by plan
  const revenueByPlan = (plans || []).map((plan: any) => {
    const planSubs = subscriptions.filter((s: any) => s.plan?.plan_code === plan.paystack_plan_code);
    const planActiveSubs = planSubs.filter((s: any) => s.status === 'active');
    // Estimate revenue based on plan price and active subscribers
    const planRevenue = planActiveSubs.length * plan.price;
    
    return {
      name: plan.name,
      revenue: planRevenue,
      active_subscribers: planActiveSubs.length,
      platform_fee: planActiveSubs.length * PLATFORM_FEE_PER_TRANSACTION,
      net_revenue: Math.max(0, planRevenue - (planActiveSubs.length * PLATFORM_FEE_PER_TRANSACTION)),
    };
  });

  // Subscribers by plan
  const subscribersByPlan = (plans || []).map((plan: any) => {
    const planSubs = subscriptions.filter((s: any) => s.plan?.plan_code === plan.paystack_plan_code);
    return {
      name: plan.name,
      active: planSubs.filter((s: any) => s.status === 'active').length,
      defaulted: planSubs.filter((s: any) => ['attention', 'non-renewing'].includes(s.status)).length,
      churned: planSubs.filter((s: any) => ['cancelled', 'canceled', 'expired'].includes(s.status)).length,
    };
  });

  // Defaulted subscribers with details
  const defaultedList = defaultedSubscribers.map((s: any) => ({
    id: s.subscription_code,
    email: s.customer?.email || 'Unknown',
    customer_name: `${s.customer?.first_name || ''} ${s.customer?.last_name || ''}`.trim() || 'Unknown',
    plan: s.plan?.name || 'Unknown',
    amount: (s.amount || 0) / 100,
    status: s.status,
    date: s.updatedAt || s.createdAt,
    reason: s.status === 'attention' ? 'Payment Failed' : s.status === 'non-renewing' ? 'Non-Renewing' : 'Unknown',
  }));

  const churnRate = subscriptions.length > 0 
    ? Math.round((churnedSubscribers.length / subscriptions.length) * 100 * 10) / 10 
    : 0;

  const arpu = activeSubscribers.length > 0 
    ? Math.round(totalRevenue / activeSubscribers.length) 
    : 0;

  return {
    total_revenue: totalRevenue,
    recurring_revenue: recurringRevenue,
    platform_fee: platformFee,
    transaction_count: transactionCount,
    mrr: mrr,
    arr: arr,
    active_subscribers: activeSubscribers.length,
    churned_subscribers: churnedSubscribers.length,
    defaulted_subscribers: defaultedSubscribers.length,
    total_subscribers: subscriptions.length,
    churn_rate: churnRate,
    arpu,
    revenue_by_plan: revenueByPlan,
    monthly_revenue_trend: monthlyRevenueTrend,
    subscriber_growth: subscriberGrowthTrend,
    subscribers_by_plan: subscribersByPlan,
    plan_distribution: planDistribution,
    defaulted_list: defaultedList,
  };
}

async function getLocalOrganizationAnalytics(supabase: any, orgId: string, plans: any[]) {
  const planIds = plans?.map((p: any) => p.id) || [];
  
  if (planIds.length === 0) {
    return {
      total_revenue: 0,
      recurring_revenue: 0,
      platform_fee: 0,
      mrr: 0,
      arr: 0,
      active_subscribers: 0,
      churned_subscribers: 0,
      defaulted_subscribers: 0,
      churn_rate: 0,
      arpu: 0,
      revenue_by_plan: [],
      monthly_revenue_trend: [],
      subscriber_growth: [],
      subscribers_by_plan: [],
      plan_distribution: [],
      defaulted_list: [],
    };
  }

  const { data: allSubscribers } = await supabase
    .from('subscribers')
    .select('*, subscription_plans(name, price, interval)')
    .in('plan_id', planIds);

  const subscribers = allSubscribers || [];
  
  const activeStatuses = ['active'];
  const churnedStatuses = ['cancelled', 'canceled', 'expired'];
  const defaultedStatuses = ['attention', 'paused', 'non-renewing'];

  const activeSubscribers = subscribers.filter((s: any) => activeStatuses.includes(s.status));
  const churnedSubscribers = subscribers.filter((s: any) => churnedStatuses.includes(s.status));
  const defaultedSubscribers = subscribers.filter((s: any) => defaultedStatuses.includes(s.status));

  const subscriberIds = subscribers.map((s: any) => s.id);
  let transactions: any[] = [];
  
  if (subscriberIds.length > 0) {
    const { data } = await supabase
      .from('transactions')
      .select('*')
      .in('subscriber_id', subscriberIds)
      .eq('status', 'success');
    transactions = data || [];
  }

  const totalRevenue = transactions.reduce((sum: number, t: any) => sum + (t.amount || 0), 0);
  const transactionCount = transactions.length;
  const platformFee = transactionCount * PLATFORM_FEE_PER_TRANSACTION;
  const recurringRevenue = Math.max(0, totalRevenue - platformFee);

  // Calculate MRR from active subscribers
  const mrr = activeSubscribers.reduce((sum: number, s: any) => {
    const price = s.subscription_plans?.price || 0;
    const interval = s.subscription_plans?.interval || 'monthly';
    
    switch (interval) {
      case 'daily': return sum + (price * 30);
      case 'weekly': return sum + (price * 4);
      case 'monthly': return sum + price;
      case 'quarterly': return sum + (price / 3);
      case 'biannually': return sum + (price / 6);
      case 'annually': return sum + (price / 12);
      default: return sum + price;
    }
  }, 0);

  const arr = mrr * 12;

  return {
    total_revenue: totalRevenue,
    recurring_revenue: recurringRevenue,
    platform_fee: platformFee,
    transaction_count: transactionCount,
    mrr: mrr,
    arr: arr,
    active_subscribers: activeSubscribers.length,
    churned_subscribers: churnedSubscribers.length,
    defaulted_subscribers: defaultedSubscribers.length,
    total_subscribers: subscribers.length,
    churn_rate: subscribers.length > 0 ? Math.round((churnedSubscribers.length / subscribers.length) * 100 * 10) / 10 : 0,
    arpu: activeSubscribers.length > 0 ? Math.round(totalRevenue / activeSubscribers.length) : 0,
    revenue_by_plan: [],
    monthly_revenue_trend: [],
    subscriber_growth: [],
    subscribers_by_plan: [],
    plan_distribution: [],
    defaulted_list: defaultedSubscribers.map((s: any) => ({
      id: s.id,
      email: s.email,
      customer_name: s.customer_name || 'Unknown',
      plan: s.subscription_plans?.name || 'Unknown',
      amount: s.amount,
      status: s.status,
      date: s.payment_failed_at,
      reason: s.status === 'attention' ? 'Payment Failed' : s.status,
      retry_count: s.retry_count || 0,
      last_retry_at: s.last_retry_at,
    })),
  };
}

async function suspendOrganization(supabase: any, actorId: string, orgId: string, reason: string) {
  const { error } = await supabase
    .from('organizations')
    .update({
      is_suspended: true,
      suspended_at: new Date().toISOString(),
      suspended_by: actorId,
      suspension_reason: reason,
    })
    .eq('id', orgId);

  if (error) throw error;

  await supabase.from('audit_logs').insert({
    actor_id: actorId,
    action: 'suspend_organization',
    entity_type: 'organization',
    entity_id: orgId,
    details: { reason },
  });

  return { success: true };
}

async function restoreOrganization(supabase: any, actorId: string, orgId: string) {
  const { error } = await supabase
    .from('organizations')
    .update({
      is_suspended: false,
      suspended_at: null,
      suspended_by: null,
      suspension_reason: null,
    })
    .eq('id', orgId);

  if (error) throw error;

  await supabase.from('audit_logs').insert({
    actor_id: actorId,
    action: 'restore_organization',
    entity_type: 'organization',
    entity_id: orgId,
  });

  return { success: true };
}

async function approveDeletion(supabase: any, actorId: string, requestId: string) {
  const { data: request, error: fetchError } = await supabase
    .from('deletion_requests')
    .select('org_id')
    .eq('id', requestId)
    .single();

  if (fetchError) throw fetchError;

  const { error } = await supabase
    .from('deletion_requests')
    .update({
      status: 'approved',
      processed_at: new Date().toISOString(),
      processed_by: actorId,
    })
    .eq('id', requestId);

  if (error) throw error;

  await supabase.from('organizations').delete().eq('id', request.org_id);

  await supabase.from('audit_logs').insert({
    actor_id: actorId,
    action: 'approve_deletion',
    entity_type: 'deletion_request',
    entity_id: requestId,
    details: { org_id: request.org_id },
  });

  return { success: true };
}

async function rejectDeletion(supabase: any, actorId: string, requestId: string) {
  const { error } = await supabase
    .from('deletion_requests')
    .update({
      status: 'rejected',
      processed_at: new Date().toISOString(),
      processed_by: actorId,
    })
    .eq('id', requestId);

  if (error) throw error;

  await supabase.from('audit_logs').insert({
    actor_id: actorId,
    action: 'reject_deletion',
    entity_type: 'deletion_request',
    entity_id: requestId,
  });

  return { success: true };
}

async function approvePayout(supabase: any, actorId: string, requestId: string) {
  const { error } = await supabase
    .from('payout_requests')
    .update({
      status: 'approved',
      processed_at: new Date().toISOString(),
      processed_by: actorId,
    })
    .eq('id', requestId);

  if (error) throw error;

  await supabase.from('audit_logs').insert({
    actor_id: actorId,
    action: 'approve_payout',
    entity_type: 'payout_request',
    entity_id: requestId,
  });

  return { success: true };
}

async function rejectPayout(supabase: any, actorId: string, requestId: string, reason: string) {
  const { error } = await supabase
    .from('payout_requests')
    .update({
      status: 'rejected',
      processed_at: new Date().toISOString(),
      processed_by: actorId,
      notes: reason,
    })
    .eq('id', requestId);

  if (error) throw error;

  await supabase.from('audit_logs').insert({
    actor_id: actorId,
    action: 'reject_payout',
    entity_type: 'payout_request',
    entity_id: requestId,
    details: { reason },
  });

  return { success: true };
}

async function completePayout(supabase: any, actorId: string, requestId: string) {
  const { error } = await supabase
    .from('payout_requests')
    .update({
      status: 'completed',
      processed_at: new Date().toISOString(),
      processed_by: actorId,
    })
    .eq('id', requestId);

  if (error) throw error;

  await supabase.from('audit_logs').insert({
    actor_id: actorId,
    action: 'complete_payout',
    entity_type: 'payout_request',
    entity_id: requestId,
  });

  return { success: true };
}

async function getPayoutRequests(supabase: any, status?: string) {
  let query = supabase
    .from('payout_requests')
    .select('*, organizations(org_name, email, account_number, account_name, bank_name)')
    .order('created_at', { ascending: false });

  if (status) {
    query = query.eq('status', status);
  }

  const { data, error } = await query;
  if (error) throw error;

  return { payout_requests: data };
}

async function getEligiblePayouts(supabase: any) {
  // Get all organizations with their revenue data
  const { data: organizations } = await supabase
    .from('organizations')
    .select('*')
    .eq('paystack_connected', true);
  const secrets = await listOrgPaystackSecrets();

  const eligiblePayouts = await Promise.all((organizations || []).filter((org: any) => secrets.has(org.id)).map(async (org: any) => {
    const { transactions } = await fetchPaystackData(secrets.get(org.id)!);
    const totalRevenue = transactions.reduce((sum: number, t: any) => sum + (t.amount || 0), 0) / 100;
    const platformFee = transactions.length * PLATFORM_FEE_PER_TRANSACTION;
    const amountOwed = Math.max(0, totalRevenue - platformFee);

    // Get completed payouts
    const { data: completedPayouts } = await supabase
      .from('payout_requests')
      .select('amount')
      .eq('org_id', org.id)
      .eq('status', 'completed');

    const totalPaidOut = (completedPayouts || []).reduce((sum: number, p: any) => sum + p.amount, 0);
    const eligibleAmount = Math.max(0, amountOwed - totalPaidOut);

    return {
      org_id: org.id,
      org_name: org.org_name,
      email: org.email,
      total_revenue: totalRevenue,
      platform_fee: platformFee,
      amount_owed: amountOwed,
      total_paid_out: totalPaidOut,
      eligible_amount: eligibleAmount,
      bank_name: org.bank_name,
      account_number: org.account_number,
      account_name: org.account_name,
    };
  }));

  return { eligible_payouts: eligiblePayouts.filter(p => p.eligible_amount > 0) };
}

async function getDeletionRequests(supabase: any, status?: string) {
  let query = supabase
    .from('deletion_requests')
    .select('*, organizations(org_name, email)')
    .order('created_at', { ascending: false });

  if (status) {
    query = query.eq('status', status);
  }

  const { data, error } = await query;
  if (error) throw error;

  return { deletion_requests: data };
}

async function getAuditLogs(supabase: any, entityType?: string, entityId?: string, limit: number = 100) {
  let query = supabase
    .from('audit_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (entityType) {
    query = query.eq('entity_type', entityType);
  }
  if (entityId) {
    query = query.eq('entity_id', entityId);
  }

  const { data, error } = await query;
  if (error) throw error;

  return { audit_logs: data };
}

async function getPlatformStats(supabase: any, dataSource: string = 'paystack') {
  console.log(`Fetching platform stats with ${dataSource} data source...`);
  
  // Organization counts
  const { count: totalOrgs } = await supabase
    .from('organizations')
    .select('*', { count: 'exact', head: true });

  const { count: activeOrgs } = await supabase
    .from('organizations')
    .select('*', { count: 'exact', head: true })
    .eq('is_suspended', false);

  const { count: suspendedOrgs } = await supabase
    .from('organizations')
    .select('*', { count: 'exact', head: true })
    .eq('is_suspended', true);

  let totalSubscribers = 0;
  let activeSubscribers = 0;
  let defaultedSubscribers = 0;
  let totalRevenue = 0;
  let totalTransactions = 0;
  let totalMRR = 0;
  let failedPayments = 0;

  // Setup trend data for last 6 months
  const trendData: { [key: string]: { orgs: number, subs: number, rev: number } } = {};
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = d.toISOString().slice(0, 7); // YYYY-MM
    trendData[key] = { orgs: 0, subs: 0, rev: 0 };
  }

  // Calculate org growth over last 6 months
  const { data: allOrgs } = await supabase.from('organizations').select('created_at');
  allOrgs?.forEach((o: any) => {
    const orgDate = new Date(o.created_at);
    Object.keys(trendData).forEach(monthKey => {
      const monthDate = new Date(monthKey + '-01T23:59:59Z');
      // Shift monthDate to the end of that month
      monthDate.setMonth(monthDate.getMonth() + 1);
      monthDate.setDate(0);
      if (orgDate <= monthDate) {
        trendData[monthKey].orgs++;
      }
    });
  });

  if (dataSource === 'local') {
    // ----------------------------------------
    // LOCAL DB DATA SOURCE
    // ----------------------------------------
    
    // Subscribers
    const { data: allSubscribers } = await supabase
      .from('subscribers')
      .select('*, subscription_plans(price, interval)');
    
    const subscribers = allSubscribers || [];
    totalSubscribers = subscribers.length;
    activeSubscribers = subscribers.filter((s: any) => ['active'].includes(s.status)).length;
    defaultedSubscribers = subscribers.filter((s: any) => ['attention', 'paused', 'non-renewing'].includes(s.status)).length;

    // Calculate MRR from active local subscribers
    const activeSubs = subscribers.filter((s: any) => ['active'].includes(s.status));
    totalMRR = activeSubs.reduce((sum: number, s: any) => {
      const price = s.subscription_plans?.price || 0;
      const interval = s.subscription_plans?.interval || 'monthly';
      
      switch (interval) {
        case 'daily': return sum + (price * 30);
        case 'weekly': return sum + (price * 4);
        case 'monthly': return sum + price;
        case 'quarterly': return sum + (price / 3);
        case 'biannually': return sum + (price / 6);
        case 'annually': return sum + (price / 12);
        default: return sum + price;
      }
    }, 0);

    // Transactions
    const { data: allTransactions } = await supabase
      .from('transactions')
      .select('amount, status, created_at');
    
    const transactions = allTransactions || [];
    const successfulTransactions = transactions.filter((t: any) => t.status === 'success');
    totalTransactions = successfulTransactions.length;
    totalRevenue = successfulTransactions.reduce((sum: number, t: any) => sum + (t.amount || 0), 0);
    failedPayments = transactions.filter((t: any) => t.status === 'failed').length;

    // Populate trend data for subs and rev
    subscribers.forEach((s: any) => {
      const subDate = new Date(s.created_at);
      Object.keys(trendData).forEach(monthKey => {
        const monthDate = new Date(monthKey + '-01T23:59:59Z');
        monthDate.setMonth(monthDate.getMonth() + 1);
        monthDate.setDate(0);
        if (subDate <= monthDate) {
          trendData[monthKey].subs++;
        }
      });
    });

    successfulTransactions.forEach((t: any) => {
      const tDate = new Date(t.created_at);
      const monthKey = tDate.toISOString().slice(0, 7);
      if (trendData[monthKey]) {
        trendData[monthKey].rev += (t.amount || 0);
      }
    });

  } else {
    // ----------------------------------------
    // PAYSTACK API DATA SOURCE
    // ----------------------------------------
    const { data: orgsWithKeys } = await supabase
      .from('organizations')
      .select('id, org_name')
      .eq('paystack_connected', true);
    const secrets = await listOrgPaystackSecrets();

    // Fetch live data from Paystack for each organization
    for (const org of orgsWithKeys || []) {
    const orgSecret = secrets.get(org.id);
    if (!orgSecret) continue;

    try {
      const { subscriptions, transactions } = await fetchPaystackData(orgSecret);
      
      totalSubscribers += subscriptions.length;
      activeSubscribers += subscriptions.filter((s: any) => s.status === 'active').length;
      defaultedSubscribers += subscriptions.filter((s: any) => 
        ['attention', 'non-renewing'].includes(s.status)
      ).length;
      
      totalRevenue += transactions.reduce((sum: number, t: any) => sum + (t.amount || 0), 0) / 100;
      totalTransactions += transactions.length;
      totalMRR += calculateMRR(subscriptions);

      // Count failed transactions
      const failedResponse = await fetch('https://api.paystack.co/transaction?status=failed&perPage=1000', {
        headers: {
          'Authorization': `Bearer ${orgSecret}`,
          'Content-Type': 'application/json',
        },
      });
      if (failedResponse.ok) {
        const failedData = await failedResponse.json();
        failedPayments += (failedData.data || []).length;
      }

      // Add to trend data
      subscriptions.forEach((s: any) => {
        const subDate = new Date(s.createdAt || s.created_at);
        Object.keys(trendData).forEach(monthKey => {
          const monthDate = new Date(monthKey + '-01T23:59:59Z');
          monthDate.setMonth(monthDate.getMonth() + 1);
          monthDate.setDate(0);
          if (subDate <= monthDate) {
            trendData[monthKey].subs++;
          }
        });
      });

      transactions.forEach((t: any) => {
        const tDate = new Date(t.paid_at || t.created_at);
        const monthKey = tDate.toISOString().slice(0, 7);
        if (trendData[monthKey]) {
          trendData[monthKey].rev += (t.amount || 0) / 100;
        }
      });

        console.log(`Org ${org.org_name}: ${subscriptions.length} subs, ₦${transactions.reduce((s: number, t: any) => s + (t.amount || 0), 0) / 100} revenue`);
      } catch (error) {
        console.error(`Error fetching Paystack data for org ${org.org_name}:`, error);
      }
    }
  }

  // Format trend data for frontend
  const formattedTrendData = Object.entries(trendData).map(([month, data]) => ({
    m: new Date(month + '-01').toLocaleDateString('en-US', { month: 'short' }),
    orgs: data.orgs,
    subs: data.subs,
    rev: data.rev
  }));

  const platformEarnings = totalTransactions * PLATFORM_FEE_PER_TRANSACTION;
  const roundedMRR = Math.round(totalMRR);
  const totalARR = roundedMRR * 12;

  // Pending counts
  const { count: pendingPayouts } = await supabase
    .from('payout_requests')
    .select('*', { count: 'exact', head: true })
    .eq('status', 'pending');

  const { count: pendingDeletions } = await supabase
    .from('deletion_requests')
    .select('*', { count: 'exact', head: true })
    .eq('status', 'pending');

  const { count: pendingAppeals } = await supabase
    .from('suspension_appeals')
    .select('*', { count: 'exact', head: true })
    .eq('status', 'pending');

  console.log(`Platform totals: ${totalSubscribers} subscribers, ${activeSubscribers} active, ₦${totalRevenue.toLocaleString()} revenue, ${totalTransactions} transactions`);

  return {
    total_organizations: totalOrgs || 0,
    active_organizations: activeOrgs || 0,
    suspended_organizations: suspendedOrgs || 0,
    total_subscribers: totalSubscribers,
    active_subscribers: activeSubscribers,
    defaulted_subscribers: defaultedSubscribers,
    total_revenue: totalRevenue,
    platform_earnings: platformEarnings,
    transaction_count: totalTransactions,
    mrr: totalMRR,
    arr: totalARR,
    failed_payments: failedPayments,
    pending_payouts: pendingPayouts || 0,
    pending_deletions: pendingDeletions || 0,
    pending_appeals: pendingAppeals || 0,
    trend_data: formattedTrendData,
  };
}

async function getDefaultedSubscribers(supabase: any, orgId?: string) {
  // Get all organizations with Paystack keys
  const { data: organizations } = await supabase
    .from('organizations')
    .select('id, org_name')
    .eq('paystack_connected', true);
  const secrets = await listOrgPaystackSecrets();

  let allDefaulters: any[] = [];

  for (const org of organizations || []) {
    if (orgId && org.id !== orgId) continue;
    const orgSecret = secrets.get(org.id);
    if (!orgSecret) continue;

    try {
      const { subscriptions } = await fetchPaystackData(orgSecret);
      
      const defaulted = subscriptions
        .filter((s: any) => ['attention', 'non-renewing', 'cancelled'].includes(s.status))
        .map((s: any) => ({
          id: s.subscription_code,
          organization: org.org_name,
          org_id: org.id,
          email: s.customer?.email || 'Unknown',
          customer_name: `${s.customer?.first_name || ''} ${s.customer?.last_name || ''}`.trim() || 'Unknown',
          plan: s.plan?.name || 'Unknown',
          amount: (s.amount || 0) / 100,
          status: s.status,
          failure_reason: s.status === 'attention' ? 'Payment Failed' : 
                         s.status === 'non-renewing' ? 'Non-Renewing' : 
                         s.status === 'cancelled' ? 'Cancelled' : 'Unknown',
          next_payment_date: s.next_payment_date,
          created_at: s.createdAt,
        }));

      allDefaulters = [...allDefaulters, ...defaulted];
    } catch (error) {
      console.error(`Error fetching defaulters for org ${org.org_name}:`, error);
    }
  }

  // Also include local defaulters
  let localQuery = supabase
    .from('subscribers')
    .select('*, subscription_plans(name, price, interval, org_id, organizations(org_name))')
    .in('status', ['attention', 'paused', 'non-renewing']);

  if (orgId) {
    const { data: plans } = await supabase
      .from('subscription_plans')
      .select('id')
      .eq('org_id', orgId);
    
    const planIds = plans?.map((p: any) => p.id) || [];
    if (planIds.length > 0) {
      localQuery = localQuery.in('plan_id', planIds);
    }
  }

  const { data: localDefaulters } = await localQuery.order('payment_failed_at', { ascending: false });

  const mappedLocalDefaulters = (localDefaulters || []).map((d: any) => ({
    id: d.id,
    organization: d.subscription_plans?.organizations?.org_name || 'Unknown',
    org_id: d.subscription_plans?.org_id,
    email: d.email,
    customer_name: d.customer_name || 'Unknown',
    plan: d.subscription_plans?.name || 'Unknown',
    amount: d.amount,
    status: d.status,
    failure_reason: d.status === 'attention' ? 'Payment Failed' : d.status,
    retry_count: d.retry_count || 0,
    last_retry_at: d.last_retry_at,
    payment_failed_at: d.payment_failed_at,
    next_payment_date: d.next_payment_date,
  }));

  // Merge and deduplicate
  const allDefaultersMap = new Map();
  [...allDefaulters, ...mappedLocalDefaulters].forEach(d => {
    allDefaultersMap.set(d.email + d.plan, d);
  });

  return { defaulted_subscribers: Array.from(allDefaultersMap.values()) };
}

async function markPaymentResolved(supabase: any, actorId: string, subscriberId: string) {
  const { error } = await supabase
    .from('subscribers')
    .update({
      status: 'active',
      retry_count: 0,
      payment_failed_at: null,
      last_retry_at: null,
    })
    .eq('id', subscriberId);

  if (error) throw error;

  await supabase.from('audit_logs').insert({
    actor_id: actorId,
    action: 'mark_payment_resolved',
    entity_type: 'subscriber',
    entity_id: subscriberId,
  });

  return { success: true };
}

async function getSuspensionAppeals(supabase: any, status?: string) {
  let query = supabase
    .from('suspension_appeals')
    .select('*, organizations(org_name, email, suspension_reason)')
    .order('created_at', { ascending: false });

  if (status) {
    query = query.eq('status', status);
  }

  const { data, error } = await query;
  if (error) throw error;

  return { appeals: data || [] };
}

async function approveAppeal(supabase: any, actorId: string, appealId: string, adminNotes?: string) {
  const { data: appeal, error: fetchError } = await supabase
    .from('suspension_appeals')
    .select('org_id')
    .eq('id', appealId)
    .single();

  if (fetchError) throw fetchError;

  const { error: appealError } = await supabase
    .from('suspension_appeals')
    .update({
      status: 'approved',
      processed_at: new Date().toISOString(),
      processed_by: actorId,
      admin_notes: adminNotes,
    })
    .eq('id', appealId);

  if (appealError) throw appealError;

  const { error: orgError } = await supabase
    .from('organizations')
    .update({
      is_suspended: false,
      suspended_at: null,
      suspended_by: null,
      suspension_reason: null,
    })
    .eq('id', appeal.org_id);

  if (orgError) throw orgError;

  await supabase.from('audit_logs').insert({
    actor_id: actorId,
    action: 'approve_suspension_appeal',
    entity_type: 'suspension_appeal',
    entity_id: appealId,
    details: { org_id: appeal.org_id, admin_notes: adminNotes },
  });

  return { success: true };
}

async function rejectAppeal(supabase: any, actorId: string, appealId: string, adminNotes: string) {
  const { data: appeal, error: fetchError } = await supabase
    .from('suspension_appeals')
    .select('org_id')
    .eq('id', appealId)
    .single();

  if (fetchError) throw fetchError;

  const { error } = await supabase
    .from('suspension_appeals')
    .update({
      status: 'rejected',
      processed_at: new Date().toISOString(),
      processed_by: actorId,
      admin_notes: adminNotes,
    })
    .eq('id', appealId);

  if (error) throw error;

  await supabase.from('audit_logs').insert({
    actor_id: actorId,
    action: 'reject_suspension_appeal',
    entity_type: 'suspension_appeal',
    entity_id: appealId,
    details: { org_id: appeal.org_id, admin_notes: adminNotes },
  });

  return { success: true };
}

async function sendEmail(supabase: any, actorId: string, params: any) {
  const { org_id, recipient_email, subject, message } = params;
  
  if (!subject || !message) {
    throw new Error("Subject and message are required");
  }

  const resendApiKey = Deno.env.get("RESEND_API_KEY");
  if (!resendApiKey) {
    throw new Error("RESEND_API_KEY not configured in environment");
  }

  let recipients: string[] = [];

  if (recipient_email) {
    // Direct email provided
    recipients = [recipient_email];
    console.log(`Sending direct email to ${recipient_email}`);
  } else if (org_id) {
    // Single organization
    const { data: org, error: orgError } = await supabase
      .from("organizations")
      .select("email, org_name")
      .eq("id", org_id)
      .single();

    if (orgError || !org) throw new Error("Organization not found");
    recipients = [org.email];
    console.log(`Sending specific email to ${org.org_name} (${org.email})`);
  } else {
    // Broadcast to all organizations
    const { data: orgs, error: orgsError } = await supabase
      .from("organizations")
      .select("email");

    if (orgsError) throw orgsError;
    recipients = (orgs || []).map((o: any) => o.email).filter(Boolean);
    console.log(`Broadcasting email to ${recipients.length} organizations`);
  }

  if (recipients.length === 0) {
    throw new Error("No recipients found");
  }

  // Send via Resend
  const resendRes = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${resendApiKey}`,
    },
    body: JSON.stringify({
      from: "Recurra <no-reply@support.recurrra.com>",
      to: recipients,
      subject: subject,
      html: `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
          <div style="padding: 20px 0; line-height: 1.6;">
            ${message.replace(/\n/g, '<br/>')}
          </div>
          <p style="font-size: 12px; color: #999; margin-top: 40px; border-top: 1px solid #eee; padding-top: 10px;">
            This is an official administrative message from Recurra Platform.
          </p>
        </div>
      `,
    }),
  });

  const resendData = await resendRes.json();

  if (!resendRes.ok) {
    console.error("Resend delivery failed:", resendData);
    throw new Error(`Failed to deliver email: ${resendData.message || 'Unknown error'}`);
  }

  // Audit the action
  await supabase.from("audit_logs").insert({
    actor_id: actorId,
    action: org_id ? "send_email_direct" : "send_email_broadcast",
    entity_type: "organization",
    entity_id: org_id || "broadcast_all",
    details: { subject, recipient_count: recipients.length },
  });

  // Log to email_logs for Email History dashboard
  const emailLogsPayload = recipients.map(email => ({
    recipient_email: email,
    org_id: org_id || null, // Best effort if it was a broadcast
    subject: subject,
    email_type: "superadmin_message",
    status: "sent",
    resend_id: resendData.id ?? null,
  }));

  const { error: logErr } = await supabase.from("email_logs").insert(emailLogsPayload);
  if (logErr) {
    console.error("Failed to insert into email_logs:", logErr);
  }

  return { success: true, message: `Email delivered to ${recipients.length} recipient(s).` };
}

async function updateApiKeys(supabase: any, actorId: string, orgId: string, publicKey: string, secretKey: string) {
  if (!orgId || !publicKey || !secretKey) throw new PaystackKeyError("Both keys are required.");

  // Keys set for an org that asked Recurra to handle payments are marked admin-managed
  const { data: orgData } = await supabase
    .from('organizations')
    .select('recurra_handling_request')
    .eq('id', orgId)
    .single();
  const isRecurraManaged = !!(orgData?.recurra_handling_request);

  const { last4, mode } = await saveOrgPaystackKeys({ orgId, publicKey, secretKey, actorId, managedByRecurra: isRecurraManaged });

  await supabase.from('audit_logs').insert({
    actor_id: actorId,
    action: 'update_api_keys',
    entity_type: 'organization',
    entity_id: orgId,
    details: { update_type: 'paystack_keys', recurra_managed: isRecurraManaged, key_last4: last4, mode },
  });

  // Status only. The key is never sent back.
  return { success: true, key_last4: last4, mode };
}

/**
 * Standard (one-time) payment links an organisation created, with every payment
 * made against each. Quick-checkout payments are left out, as on the org's own page.
 * Read-only: the Core Panel can watch these but not change them.
 */
async function getOrganizationPayments(supabase: any, orgId: string) {
  if (!orgId) throw new Error('Missing organisation');

  const { data: links, error } = await supabase
    .from('one_time_payments')
    .select('id, name, description, amount, currency, is_active, is_paid, paid_at, paid_by_name, paid_by_email, paystack_reference, created_at')
    .eq('org_id', orgId)
    // neq(true) alone would drop rows where the flag is null
    .or('is_quick_payment.is.null,is_quick_payment.eq.false')
    .order('created_at', { ascending: false });
  if (error) throw error;

  const ids = (links || []).map((l: any) => l.id);
  let transactions: any[] = [];
  // Fetched in batches so a long id list doesn't overflow the request URL
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error: txnError } = await supabase
      .from('one_time_payment_transactions')
      .select('id, payment_id, amount, payer_name, payer_email, paystack_reference, paid_at')
      .in('payment_id', ids.slice(i, i + 200));
    if (txnError) throw txnError;
    transactions = transactions.concat(data || []);
  }

  const byLink = new Map<string, any[]>();
  transactions.forEach((t) => {
    const list = byLink.get(t.payment_id) || [];
    list.push({
      id: t.id,
      amount: Number(t.amount) || 0,
      payer_name: t.payer_name,
      payer_email: t.payer_email,
      reference: t.paystack_reference,
      paid_at: t.paid_at,
    });
    byLink.set(t.payment_id, list);
  });

  const payments = (links || []).map((link: any) => {
    const list = byLink.get(link.id) || [];
    // Older single-use links recorded the payer on the link itself, with no transaction row
    if (list.length === 0 && link.is_paid) {
      list.push({
        id: `${link.id}-legacy`,
        amount: Number(link.amount) || 0,
        payer_name: link.paid_by_name,
        payer_email: link.paid_by_email,
        reference: link.paystack_reference,
        paid_at: link.paid_at || link.created_at,
      });
    }
    list.sort((a, b) => new Date(b.paid_at).getTime() - new Date(a.paid_at).getTime());
    return {
      id: link.id,
      name: link.name,
      description: link.description,
      amount: Number(link.amount) || 0,
      currency: link.currency || 'NGN',
      is_active: link.is_active !== false,
      created_at: link.created_at,
      payment_count: list.length,
      total_collected: list.reduce((sum, t) => sum + t.amount, 0),
      last_paid_at: list[0]?.paid_at ?? null,
      transactions: list,
    };
  });

  const all = payments.flatMap((p: any) => p.transactions);
  return {
    payments,
    summary: {
      links: payments.length,
      active_links: payments.filter((p: any) => p.is_active).length,
      payment_count: all.length,
      total_collected: all.reduce((sum: number, t: any) => sum + t.amount, 0),
      unique_payers: new Set(all.map((t: any) => (t.payer_email || '').toLowerCase()).filter(Boolean)).size,
      last_paid_at: all.reduce((latest: string | null, t: any) => (!latest || new Date(t.paid_at) > new Date(latest) ? t.paid_at : latest), null),
    },
  };
}

/** Lets the organisation take payments through Recurra's platform key */
async function assignPlatformKeyAction(supabase: any, actorId: string, orgId: string) {
  if (!orgId) throw new PaystackKeyError("Missing organisation.");
  await assignPlatformKey(orgId, actorId);

  await supabase.from('audit_logs').insert({
    actor_id: actorId,
    action: 'assign_platform_key',
    entity_type: 'organization',
    entity_id: orgId,
    details: { update_type: 'paystack_keys', uses_platform_key: true },
  });

  return { success: true };
}

/** Takes the platform key (and any keys Recurra set) away; the org can't take payments until it has keys again */
async function revokePlatformKeyAction(supabase: any, actorId: string, orgId: string, reason?: string) {
  if (!orgId) throw new PaystackKeyError("Missing organisation.");
  const { stillAcceptingPayments } = await revokePlatformKey(orgId, actorId);

  await supabase.from('audit_logs').insert({
    actor_id: actorId,
    action: 'revoke_platform_key',
    entity_type: 'organization',
    entity_id: orgId,
    details: { update_type: 'paystack_keys', uses_platform_key: false, reason: reason || null, still_accepting_payments: stillAcceptingPayments },
  });

  return { success: true, accepting_payments: stillAcceptingPayments };
}

/**
 * Sets the most money (Naira) Recurra will process for an organisation.
 * cap = null removes it. Payments pause once processed volume reaches the cap.
 */
async function setProcessingCap(supabase: any, actorId: string, orgId: string, cap: unknown) {
  if (!orgId) throw new PaystackKeyError("Missing organisation.");
  let value: number | null = null;
  if (cap !== null && cap !== undefined && cap !== '') {
    value = Math.round(Number(cap) * 100) / 100;
    if (!Number.isFinite(value) || value < 0) throw new PaystackKeyError("Enter a cap of ₦0 or more.");
    if (value > 999_999_999_999) throw new PaystackKeyError("That cap is too large.");
  }

  const { data: before, error: readError } = await supabase.from('organizations').select('processing_cap').eq('id', orgId).maybeSingle();
  if (readError || !before) throw new Error('Organisation not found');

  const { error } = await supabase
    .from('organizations')
    .update({ processing_cap: value, processing_cap_updated_at: new Date().toISOString(), processing_cap_updated_by: actorId })
    .eq('id', orgId);
  if (error) throw error;

  const { data: processed } = await supabase.rpc('org_processed_volume', { p_org_id: orgId });
  const processedVolume = Number(processed) || 0;

  await supabase.from('audit_logs').insert({
    actor_id: actorId,
    action: value === null ? 'remove_processing_cap' : 'set_processing_cap',
    entity_type: 'organization',
    entity_id: orgId,
    details: { previous_cap: before.processing_cap == null ? null : Number(before.processing_cap), new_cap: value, processed_volume: processedVolume },
  });

  return { success: true, processing_cap: value, processed_volume: processedVolume, paused: value !== null && processedVolume >= value };
}

async function listTeamMembers(supabase: any) {
  const { data: assignments, error } = await supabase
    .from('superadmin_role_assignments')
    .select('user_id, department, created_at')
    .order('created_at', { ascending: false });

  if (error) throw error;

  const byUser: Record<string, { user_id: string; departments: SuperadminDepartment[]; assigned_at: string }> = {};

  for (const row of assignments || []) {
    if (!byUser[row.user_id]) {
      byUser[row.user_id] = { user_id: row.user_id, departments: [], assigned_at: row.created_at };
    }
    byUser[row.user_id].departments.push(row.department);
  }

  const members = await Promise.all(
    Object.values(byUser).map(async (member) => {
      const { data: userData } = await supabase.auth.admin.getUserById(member.user_id);
      return {
        ...member,
        email: userData?.user?.email || 'Unknown',
      };
    }),
  );

  return { members };
}

async function assignDepartmentRole(
  supabase: any,
  actorId: string,
  email: string,
  department: SuperadminDepartment,
) {
  const validDepartments: SuperadminDepartment[] = ['auditor', 'it_admin', 'marketing'];
  if (!validDepartments.includes(department)) {
    throw new Error('Invalid department');
  }

  const { data: users, error: listError } = await supabase.auth.admin.listUsers();
  if (listError) throw listError;

  const targetUser = users.users.find((u: any) => u.email?.toLowerCase() === email.toLowerCase());
  if (!targetUser) {
    throw new Error('No user found with that email. They must create a Recurra account first.');
  }

  const { error } = await supabase
    .from('superadmin_role_assignments')
    .upsert(
      { user_id: targetUser.id, department, assigned_by: actorId },
      { onConflict: 'user_id,department' },
    );

  if (error) throw error;

  await supabase.from('audit_logs').insert({
    actor_id: actorId,
    action: 'assign_department_role',
    entity_type: 'superadmin_role',
    entity_id: targetUser.id,
    details: { email, department },
  });

  return { success: true };
}

async function removeDepartmentRole(
  supabase: any,
  actorId: string,
  userId: string,
  department: SuperadminDepartment,
) {
  const { error } = await supabase
    .from('superadmin_role_assignments')
    .delete()
    .eq('user_id', userId)
    .eq('department', department);

  if (error) throw error;

  await supabase.from('audit_logs').insert({
    actor_id: actorId,
    action: 'remove_department_role',
    entity_type: 'superadmin_role',
    entity_id: userId,
    details: { department },
  });

  return { success: true };
}
