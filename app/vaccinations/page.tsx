'use client';

import { useState, useEffect, useCallback, ChangeEvent } from 'react';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageSkeleton } from '@/components/layout/PageSkeleton';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Modal } from '@/components/ui/Modal';
import { SyringeIcon, AlertIcon, CheckIcon } from '@/components/ui/Icons';
import { SafeUser, VaccineType, VaccinationAlert, VaccinationWithCattle } from '@/lib/types';

interface Cattle {
  id: string;
  code: string;
  name?: string;
  sex: 'macho' | 'hembra';
  status: string;
}

export default function VaccinationsPage() {
  const [user, setUser] = useState<SafeUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const router = useRouter();
  const [vaccineTypes, setVaccineTypes] = useState<VaccineType[]>([]);
  const [cattle, setCattle] = useState<Cattle[]>([]);
  const [alerts, setAlerts] = useState<VaccinationAlert[]>([]);
  const [selectedCattle, setSelectedCattle] = useState<string[]>([]);
  const [selectedVaccineType, setSelectedVaccineType] = useState<string>('');
  const [appliedDate, setAppliedDate] = useState(() => {
    const today = new Date();
    return today.toISOString().split('T')[0];
  });
  const [dose, setDose] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [massLoading, setMassLoading] = useState(false);
  const [vaccinatingAlert, setVaccinatingAlert] = useState<string | null>(null);
  const [deleteLookupLoading, setDeleteLookupLoading] = useState(false);
  const [vaccinationsToDelete, setVaccinationsToDelete] = useState<VaccinationWithCattle[]>([]);
  const [selectedVaccinationIds, setSelectedVaccinationIds] = useState<string[]>([]);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deletingVaccination, setDeletingVaccination] = useState(false);

  // Cargar tipos de vacuna
  const loadVaccineTypes = useCallback(async () => {
    try {
      const response = await fetch('/api/vaccine-types');
      if (response.ok) {
        const data = await response.json();
        setVaccineTypes(Array.isArray(data.vaccine_types) ? data.vaccine_types : []);
      }
    } catch (error) {
      console.error('Error cargando tipos de vacuna:', error);
      setVaccineTypes([]);
    }
  }, []);

  // Cargar animales activos
  const loadCattle = useCallback(async () => {
    try {
      const response = await fetch('/api/cattle?status=activo');
      if (response.ok) {
        const data = await response.json();
        setCattle(Array.isArray(data.cattle) ? data.cattle : []);
      }
    } catch (error) {
      console.error('Error cargando animales:', error);
      setCattle([]);
    }
  }, []);

  // Cargar alertas
  const loadAlerts = useCallback(async () => {
    try {
      const response = await fetch('/api/vaccinations/alerts');
      if (response.ok) {
        const data = await response.json();
        setAlerts(Array.isArray(data.alerts) ? data.alerts : []);
      }
    } catch (error) {
      // Silenciar error si no es admin/veterinario
      setAlerts([]);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    const fetchUser = async () => {
      try {
        const response = await fetch('/api/auth/me', {
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
          },
        });

        if (!response.ok) {
          if (isMounted) {
            setUser(null);
            setAuthLoading(false);
          }
          setTimeout(() => router.push('/login'), 100);
          return;
        }

        const userData = await response.json();
        if (isMounted) {
          setUser(userData.user);
        }
      } catch (error) {
        console.error('Error fetching auth user:', error);
        if (isMounted) {
          setUser(null);
        }
        setTimeout(() => router.push('/login'), 100);
      } finally {
        if (isMounted) {
          setAuthLoading(false);
        }
      }
    };

    fetchUser();
    loadVaccineTypes();
    loadCattle();
    loadAlerts();

    return () => {
      isMounted = false;
    };
  }, [loadVaccineTypes, loadCattle, loadAlerts, router]);

  // Registrar vacunación individual
  const registerVaccination = async (cattleId: string) => {
    if (!selectedVaccineType) return;

    setLoading(true);
    try {
      const response = await fetch('/api/vaccinations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cattle_id: cattleId,
          vaccine_type_id: selectedVaccineType,
          applied_date: appliedDate,
          dose: dose || undefined,
          notes: notes || undefined,
        }),
      });

      if (response.ok) {
        alert('Vacunación registrada exitosamente');
        await loadAlerts(); // Recargar alertas
        setSelectedCattle([]); // Limpiar selección
      } else {
        const error = await response.json();
        alert(error.error || 'Error registrando vacunación');
      }
    } catch (error) {
      console.error('Error:', error);
      alert('Error registrando vacunación');
    } finally {
      setLoading(false);
    }
  };

  // Registrar vacunación masiva
  const registerMassVaccination = async () => {
    if (eligibleSelectedCattle.length === 0 || !selectedVaccineType) return;

    setMassLoading(true);
    try {
      const response = await fetch('/api/vaccinations/mass', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cattle_ids: eligibleSelectedCattle,
          vaccine_type_id: selectedVaccineType,
          applied_date: appliedDate,
          dose: dose || undefined,
          notes: notes || undefined,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        const result = data.result;

        let message = `Vacunación masiva completada:\n`;
        message += `Solicitados: ${result.total_requested}\n`;
        message += `Aplicados: ${result.total_applied}\n`;

        if (result.skipped.length > 0) {
          message += `\nOmitidos:\n`;
          result.skipped.forEach((skip: { cattle_code: string; reason: string }) => {
            message += `- ${skip.cattle_code}: ${skip.reason}\n`;
          });
        }

        alert(message);
        await loadAlerts(); // Recargar alertas
        setSelectedCattle([]); // Limpiar selección
      } else {
        const error = await response.json();
        alert(error.error || 'Error en vacunación masiva');
      }
    } catch (error) {
      console.error('Error:', error);
      alert('Error en vacunación masiva');
    } finally {
      setMassLoading(false);
    }
  };

  const prepareVaccinationDeletion = async () => {
    if (selectedCattle.length !== 1) return;

    setDeleteLookupLoading(true);
    try {
      const response = await fetch(`/api/vaccinations?cattle_id=${encodeURIComponent(selectedCattle[0])}`);
      const data = await response.json();
      if (!response.ok) {
        alert(data.error || 'Error buscando vacunaciones del animal');
        return;
      }

      setVaccinationsToDelete(Array.isArray(data.vaccinations) ? data.vaccinations : []);
      setSelectedVaccinationIds([]);
      setDeleteModalOpen(true);
    } catch (error) {
      console.error('Error buscando vacunaciones para eliminar:', error);
      alert('Error buscando vacunaciones del animal');
    } finally {
      setDeleteLookupLoading(false);
    }
  };

  const toggleVaccinationDeletion = (vaccinationId: string) => {
    setSelectedVaccinationIds(previous =>
      previous.includes(vaccinationId)
        ? previous.filter(id => id !== vaccinationId)
        : [...previous, vaccinationId]
    );
  };

  const confirmVaccinationDeletion = async () => {
    if (selectedVaccinationIds.length === 0) return;

    setDeletingVaccination(true);
    try {
      const response = await fetch('/api/vaccinations', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vaccination_ids: selectedVaccinationIds }),
      });
      const data = await response.json();
      if (!response.ok) {
        alert(data.error || 'Error eliminando vacunación');
        return;
      }

      const deletedCount = Number(data.deleted_count) || 0;
      setDeleteConfirmOpen(false);
      setDeleteModalOpen(false);
      setVaccinationsToDelete([]);
      setSelectedVaccinationIds([]);
      await loadAlerts();
      alert(`Se eliminaron ${deletedCount} vacunación${deletedCount === 1 ? '' : 'es'}.`);
    } catch (error) {
      console.error('Error eliminando vacunación:', error);
      alert('Error eliminando vacunación');
    } finally {
      setDeletingVaccination(false);
    }
  };

  const markAlertVaccinated = async (alertItem: VaccinationAlert) => {
    const alertKey = `${alertItem.cattle_id}:${alertItem.vaccine_type_id}`;
    setVaccinatingAlert(alertKey);

    const today = new Date();
    const appliedDateToday = [
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, '0'),
      String(today.getDate()).padStart(2, '0'),
    ].join('-');

    try {
      const response = await fetch('/api/vaccinations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cattle_id: alertItem.cattle_id,
          vaccine_type_id: alertItem.vaccine_type_id,
          applied_date: appliedDateToday,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        alert(error.error || 'Error registrando vacunación');
        return;
      }

      setAlerts(previous =>
        previous.filter(alert =>
          alert.cattle_id !== alertItem.cattle_id ||
          alert.vaccine_type_id !== alertItem.vaccine_type_id
        )
      );
      await loadAlerts();
    } catch (error) {
      console.error('Error registrando vacunación desde alerta:', error);
      alert('Error registrando vacunación');
    } finally {
      setVaccinatingAlert(null);
    }
  };

  // Toggle selección de animal
  const toggleCattleSelection = (cattleId: string) => {
    setSelectedCattle(prev =>
      prev.includes(cattleId)
        ? prev.filter(id => id !== cattleId)
        : [...prev, cattleId]
    );
  };

  // Filtrar animales según restricción de sexo de la vacuna
  const selectedVaccine = vaccineTypes.find(v => v.id === selectedVaccineType);
  const eligibleCattleIds = new Set(
    selectedVaccine?.allowed_sex
      ? cattle.filter(animal => animal.sex === selectedVaccine.allowed_sex).map(animal => animal.id)
      : cattle.map(animal => animal.id)
  );
  const eligibleSelectedCattle = selectedCattle.filter(id => eligibleCattleIds.has(id));

  if (authLoading || !user) {
    return (
      <div className="min-h-screen px-4 md:px-6 py-4 bg-[var(--bg-base)]">
        <PageSkeleton variant="list" />
      </div>
    );
  }

  return (
    <AppLayout user={user}>
      <div className="container mx-auto px-4 py-6 max-w-6xl">
        {/* Header mejorado */}
      <div className="bg-gradient-to-r from-blue-600 to-cyan-600 rounded-xl p-8 text-white shadow-lg mb-6">
        <div className="flex items-center gap-4">
          <div className="bg-white/20 p-3 rounded-lg">
            <SyringeIcon className="w-8 h-8 text-white" />
          </div>
          <div>
            <h1 className="text-4xl font-bold">Gestión de Vacunaciones</h1>
            <p className="text-blue-100 mt-1">Controla el calendario de vacunación de tu hato bovino</p>
          </div>
        </div>
      </div>

      {/* Alertas mejoradas */}
      {alerts.length > 0 && (
        <div className="bg-gradient-to-r from-amber-50 to-orange-50 border-l-4 border-amber-500 rounded-lg p-6 mb-6 shadow-sm">
          <div className="flex items-start gap-3">
            <AlertIcon className="w-6 h-6 text-amber-600 flex-shrink-0 mt-1" />
            <div className="flex-1">
              <h3 className="text-lg font-semibold text-amber-900 mb-3">
                Próximas Vacunaciones ({alerts.length})
              </h3>
              <div className="space-y-2">
                {alerts.map(alert => (
                  <div key={`${alert.cattle_id}-${alert.vaccine_type_id}`} className="flex items-center justify-between gap-3 bg-[var(--surface)] p-3 rounded border border-amber-200 hover:border-amber-400 transition">
                    <div className="flex-1">
                      <span className="font-semibold text-[var(--text-primary)]">{alert.cattle_code}</span>
                      {alert.cattle_name && <span className="text-[var(--text-secondary)]"> - {alert.cattle_name}</span>}
                    </div>
                    <div className="text-right flex-1">
                      <span className="text-amber-700 font-medium text-sm">{alert.vaccine_type_name}</span>
                      <div className="text-amber-600 text-xs">Vence en {alert.days_until_due} días</div>
                    </div>
                    <Button
                      size="sm"
                      variant="success"
                      leftIcon={<CheckIcon className="w-4 h-4" />}
                      loading={vaccinatingAlert === `${alert.cattle_id}:${alert.vaccine_type_id}`}
                      disabled={vaccinatingAlert !== null}
                      onClick={() => markAlertVaccinated(alert)}
                    >
                      Vacunado
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Formulario de vacunación mejorado */}
        <div className="bg-[var(--surface)] rounded-xl shadow-md p-8 mb-6 border-t-4 border-t-blue-500">
          <h2 className="text-2xl font-bold text-[var(--text-primary)] mb-6 flex items-center gap-2">
            <SyringeIcon className="w-6 h-6 text-blue-600" />
            Registrar Vacunación
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Tipo de Vacuna *
              </label>
              <select
                value={selectedVaccineType}
                onChange={(e: ChangeEvent<HTMLSelectElement>) => setSelectedVaccineType(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
              >
                <option value="">Seleccionar vacuna</option>
                {vaccineTypes.map(vaccine => (
                  <option key={vaccine.id} value={vaccine.id}>
                    {vaccine.name} {vaccine.is_mandatory && '(Obligatoria)'}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Fecha de Aplicación *
              </label>
              <input
                type="date"
                value={appliedDate}
                onChange={(e: ChangeEvent<HTMLInputElement>) => setAppliedDate(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Dosis
              </label>
              <input
                type="text"
                value={dose}
                onChange={(e: ChangeEvent<HTMLInputElement>) => setDose(e.target.value)}
                placeholder="Ej: 2ml"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Notas
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e: ChangeEvent<HTMLInputElement>) => setNotes(e.target.value)}
                placeholder="Observaciones"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          </div>

          {selectedVaccine && selectedVaccine.allowed_sex && (
            <div className="bg-blue-50 border border-blue-200 rounded p-3 mb-4">
              <p className="text-blue-800 text-sm">
                ℹ️ Esta vacuna solo puede aplicarse a {selectedVaccine.allowed_sex === 'hembra' ? 'hembras' : 'machos'}.
                Los animales de otro sexo no se incluirán al vacunar, pero se pueden seleccionar para corregir registros anteriores.
              </p>
            </div>
          )}

          {/* Lista de animales */}
          <div className="mb-4">
            <h3 className="text-md font-medium text-gray-900 mb-2">
              Seleccionar Animales ({selectedCattle.length} seleccionados)
            </h3>
            <div className="max-h-60 overflow-y-auto border border-gray-300 rounded p-2">
              {cattle.length === 0 ? (
                <p className="text-gray-500 text-sm">No hay animales activos disponibles</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                  {cattle.map(animal => (
                    <label key={animal.id} className="flex items-center space-x-2 p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedCattle.includes(animal.id)}
                        onChange={() => toggleCattleSelection(animal.id)}
                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 dark:border-slate-600"
                      />
                      <div className="flex-1">
                        <code className="text-sm font-mono bg-slate-100 dark:bg-slate-800 px-1 rounded">
                          {animal.code}
                        </code>
                        {animal.name && <span className="text-[var(--text-secondary)] ml-1">{animal.name}</span>}
                        <span className="text-xs text-[var(--text-secondary)] ml-1">({animal.sex})</span>
                        {selectedVaccine?.allowed_sex && animal.sex !== selectedVaccine.allowed_sex && (
                          <span className="text-xs text-amber-700 ml-1">No compatible para vacunar</span>
                        )}
                      </div>
                    </label>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Botones de acción */}
          <div className="flex space-x-4">
            <button
              onClick={() => eligibleSelectedCattle.forEach(id => registerVaccination(id))}
              disabled={eligibleSelectedCattle.length === 0 || !selectedVaccineType || loading}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Registrando...' : `Vacunar Individual (${eligibleSelectedCattle.length})`}
            </button>

            <button
              onClick={registerMassVaccination}
              disabled={eligibleSelectedCattle.length === 0 || !selectedVaccineType || massLoading}
              className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {massLoading ? 'Procesando...' : `Vacunar Masiva (${eligibleSelectedCattle.length})`}
            </button>
            <Button
              variant="danger"
              onClick={prepareVaccinationDeletion}
              loading={deleteLookupLoading}
              disabled={selectedCattle.length !== 1 || loading || massLoading}
            >
              Eliminar
            </Button>
          </div>
        </div>
      </div>
      <Modal
        isOpen={deleteModalOpen}
        onClose={() => {
          if (!deletingVaccination) setDeleteModalOpen(false);
        }}
        title={`Vacunas de ${cattle.find(animal => animal.id === selectedCattle[0])?.code ?? 'animal'}`}
        actions={(
          <>
            <Button
              variant="ghost"
              onClick={() => setDeleteModalOpen(false)}
              disabled={deletingVaccination}
            >
              Cancelar
            </Button>
            <Button
              variant="danger"
              onClick={() => setDeleteConfirmOpen(true)}
              disabled={
                selectedVaccinationIds.length === 0 ||
                selectedVaccinationIds.length > 100 ||
                deletingVaccination
              }
            >
              Eliminar seleccionadas ({selectedVaccinationIds.length})
            </Button>
          </>
        )}
        size="lg"
      >
        {vaccinationsToDelete.length === 0 ? (
          <p className="text-sm text-[var(--ink-secondary)]">
            Este animal no tiene vacunaciones registradas.
          </p>
        ) : (
          <div className="space-y-2">
            {vaccinationsToDelete.length > 100 && (
              <p className="text-sm text-[var(--ink-secondary)]">
                Puedes eliminar hasta 100 vacunas por operación.
              </p>
            )}
            <label className="flex items-center gap-2 rounded border border-[var(--border-default)] p-3 font-medium">
              <input
                type="checkbox"
                checked={selectedVaccinationIds.length === vaccinationsToDelete.length}
                onChange={() => setSelectedVaccinationIds(
                  selectedVaccinationIds.length === vaccinationsToDelete.length
                    ? []
                    : vaccinationsToDelete.map(vaccination => vaccination.id)
                )}
              />
              Seleccionar todas ({vaccinationsToDelete.length})
            </label>
            {vaccinationsToDelete.map(vaccination => (
              <label
                key={vaccination.id}
                className="flex items-start gap-3 rounded border border-[var(--border-default)] p-3 hover:bg-[var(--surface-hover)]"
              >
                <input
                  type="checkbox"
                  checked={selectedVaccinationIds.includes(vaccination.id)}
                  onChange={() => toggleVaccinationDeletion(vaccination.id)}
                  className="mt-1"
                />
                <span>
                  <span className="block font-medium">{vaccination.vaccine_name}</span>
                  <span className="block text-sm text-[var(--ink-secondary)]">
                    Aplicada el {vaccination.applied_date}
                    {vaccination.dose ? ` · Dosis: ${vaccination.dose}` : ''}
                  </span>
                </span>
              </label>
            ))}
          </div>
        )}
      </Modal>
      <ConfirmDialog
        open={deleteConfirmOpen}
        onClose={() => {
          if (!deletingVaccination) setDeleteConfirmOpen(false);
        }}
        onConfirm={confirmVaccinationDeletion}
        title="Eliminar vacunaciones"
        description={`Se eliminarán ${selectedVaccinationIds.length} vacunación${selectedVaccinationIds.length === 1 ? '' : 'es'} seleccionada${selectedVaccinationIds.length === 1 ? '' : 's'} del historial. Esta acción no se puede deshacer.`}
        variant="danger"
        confirmLabel="Eliminar"
      />
    </AppLayout>
  );
}