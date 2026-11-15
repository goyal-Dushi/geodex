import axios from 'axios';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { useAlertRulesQuery, useGeofencesQuery, useVehiclesQuery } from '@/common/hooks/useFleetQueries';
import { useHTTP } from '@/common/hooks/useHTTP';
import type { AlertEventType, AlertRule, ApiResponse } from '@/common/types/api.types';
import { extractApiError } from '@/common/utils/apiClient';
import { normalizeAlertRule } from '@/common/utils/querySync';
import { useAppStore } from '@/store/useAppStore';

export type VehicleScopeMode = 'all' | 'specific';

/**
 * Page-scoped hook managing the 3-step Alert Rule Builder, URL `?geofence_id=` pre-selection,
 * search filtering, and Edit/Delete rule operations on `/alerts`.
 *
 * @example
 * const page = useAlertRulesPage();
 * // Supports both global rules (`vehicle_id: null`) and per-vehicle alert bindings.
 */
export function useAlertRulesPage() {
  const { post, put, delete: del } = useHTTP();
  const { data: queryAlerts, isLoading } = useAlertRulesQuery();
  const { data: queryGeofences } = useGeofencesQuery();
  const { data: queryVehicles } = useVehiclesQuery();
  const [searchParams] = useSearchParams();
  const storeGeofences = useAppStore((s) => s.geofences);
  const storeVehicles = useAppStore((s) => s.vehicles);
  const storeAlertRules = useAppStore((s) => s.alertRules);
  const geofences = queryGeofences ?? storeGeofences;
  const vehicles = queryVehicles ?? storeVehicles;
  const alertRules = queryAlerts ?? storeAlertRules;
  const addAlertRule = useAppStore((s) => s.addAlertRule);
  const updateAlertRuleLocal = useAppStore((s) => s.updateAlertRuleLocal);
  const removeAlertRuleLocal = useAppStore((s) => s.removeAlertRuleLocal);

  const [geofenceId, setGeofenceId] = useState(searchParams.get('geofence_id') ?? '');
  const [scopeMode, setScopeMode] = useState<VehicleScopeMode>('all');
  const [vehicleId, setVehicleId] = useState('');
  const [eventType, setEventType] = useState<AlertEventType>('entry');
  const [editingRule, setEditingRule] = useState<AlertRule | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AlertRule | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const paramGf = searchParams.get('geofence_id');
    if (paramGf) setGeofenceId(paramGf);
  }, [searchParams]);

  const filteredRules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return alertRules;
    return alertRules.filter((rule) => {
      const gfName = (rule.geofence_name ?? '').toLowerCase();
      const vNum = (rule.vehicle_number ?? 'all vehicles global').toLowerCase();
      return gfName.includes(q) || vNum.includes(q) || rule.event_type.includes(q);
    });
  }, [alertRules, searchQuery]);

  const resetBuilder = useCallback(() => {
    setEditingRule(null);
    setScopeMode('all');
    setVehicleId('');
    setEventType('entry');
  }, []);

  const startEdit = useCallback((rule: AlertRule) => {
    setEditingRule(rule);
    setGeofenceId(rule.geofence_id);
    if (rule.vehicle_id) {
      setScopeMode('specific');
      setVehicleId(rule.vehicle_id);
    } else {
      setScopeMode('all');
      setVehicleId('');
    }
    setEventType(rule.event_type);
  }, []);

  const submitRule = useCallback(async () => {
    if (!geofenceId) {
      toast.error('Select a target geofence first.');
      return;
    }
    if (scopeMode === 'specific' && !vehicleId) {
      toast.error('Choose a specific vehicle or switch scope to All Vehicles.');
      return;
    }

    const payload = {
      geofence_id: geofenceId,
      vehicle_id: scopeMode === 'all' ? null : vehicleId,
      event_type: eventType,
      status: 'active' as const,
    };

    setIsSubmitting(true);
    try {
      if (editingRule) {
        const ruleId = editingRule.id || editingRule.alert_id;
        if (!ruleId) {
          toast.error('Alert rule identifier is missing.');
          return;
        }
        try {
          const res = await put<ApiResponse<AlertRule>>(
            `/alerts/${ruleId}`,
            payload,
            { invalidateKeys: [['alertRules']] },
          );
          const rawUpdated =
            (res as unknown as { data?: AlertRule })?.data ?? (res as unknown as AlertRule);
          const updated = normalizeAlertRule({ ...rawUpdated, id: rawUpdated.id || ruleId });
          updateAlertRuleLocal(updated);
          toast.success('Alert rule updated.');
          resetBuilder();
        } catch (err) {
          if (axios.isAxiosError(err) && (err.response?.status === 404 || err.response?.status === 405)) {
            const gf = geofences.find((g) => g.id === geofenceId);
            const vh = vehicles.find((v) => v.id === vehicleId);
            updateAlertRuleLocal({
              ...editingRule,
              id: ruleId,
              ...payload,
              geofence_name: gf?.name ?? editingRule.geofence_name,
              geofence_category: gf?.category ?? editingRule.geofence_category,
              vehicle_number: payload.vehicle_id ? vh?.vehicle_number ?? null : null,
            });
            toast.warning('Updated in local session only — implement PUT /alerts/{id} on backend.');
            resetBuilder();
          } else {
            throw err;
          }
        }
      } else {
        const res = await post<ApiResponse<AlertRule>>(
          '/alerts/configure',
          payload,
          { invalidateKeys: [['alertRules']] },
        );
        const rawConfigured =
          (res as unknown as { data?: AlertRule })?.data ?? (res as unknown as AlertRule);
        addAlertRule(normalizeAlertRule(rawConfigured));
        toast.success('Alert rule configured.');
        resetBuilder();
      }
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to save alert rule.'));
    } finally {
      setIsSubmitting(false);
    }
  }, [geofenceId, scopeMode, vehicleId, eventType, editingRule, geofences, vehicles, addAlertRule, updateAlertRuleLocal, resetBuilder, post, put]);

  const confirmDelete = useCallback(async () => {
    if (!deleteTarget) return;
    const targetId = deleteTarget.id || deleteTarget.alert_id;
    if (!targetId) {
      toast.error('Alert rule identifier is missing.');
      setDeleteTarget(null);
      return;
    }
    setIsSubmitting(true);
    try {
      await del(`/alerts/${targetId}`, { invalidateKeys: [['alertRules']] });
      removeAlertRuleLocal(targetId);
      toast.success('Alert rule deleted.');
    } catch (err) {
      if (axios.isAxiosError(err) && (err.response?.status === 404 || err.response?.status === 405)) {
        removeAlertRuleLocal(targetId);
        toast.warning('Removed in local session only — implement DELETE /alerts/{id} on backend.');
      } else {
        toast.error(extractApiError(err, 'Failed to delete alert rule.'));
      }
    } finally {
      setIsSubmitting(false);
      setDeleteTarget(null);
    }
  }, [deleteTarget, removeAlertRuleLocal, del]);

  return {
    geofences, vehicles, filteredRules, isLoading, geofenceId, setGeofenceId,
    scopeMode, setScopeMode, vehicleId, setVehicleId, eventType, setEventType,
    editingRule, deleteTarget, setDeleteTarget, searchQuery, setSearchQuery,
    isSubmitting, startEdit, resetBuilder, submitRule, confirmDelete,
  };
}
