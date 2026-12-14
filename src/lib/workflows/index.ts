import { registerWorkflows, defineSchedule, hourly } from '@lovable.dev/workflows-sdk';
import { webhookDelivery } from './webhook-delivery';
import { webhookRecovery } from './webhook-recovery';
import { billingRecovery } from './billing-recovery';
const billingSchedule = defineSchedule({id:'hourly-billing-recovery',workflow:billingRecovery,cadence:hourly(),timeZone:'UTC',input:{},overlapPolicy:'skip',enabled:true});
const recovery=defineSchedule({id:'hourly-webhook-recovery',workflow:webhookRecovery,cadence:hourly(),timeZone:'UTC',input:{},overlapPolicy:'skip',enabled:true});
export default registerWorkflows({workflows:[webhookDelivery,webhookRecovery,billingRecovery],triggers:[recovery,billingSchedule]});
