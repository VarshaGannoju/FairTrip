import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { UserPlus } from 'lucide-react';
import { getApiErrorMessage } from '../api/client';
import { inviteMemberApi, removeMemberApi, updateMemberDatesApi } from '../api/members';
import type { TripDetail, TripMember } from '../types';
import { formatDateShort, toDateInputValue } from '../utils/dates';
import { ErrorBanner } from './ErrorBanner';
import {
  Avatar,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Input,
  useToast
} from './ui';

export function TripMembersTab({
  trip,
  currentMembership
}: {
  trip: TripDetail;
  currentMembership: TripMember;
}) {
  const isOwner = currentMembership.role === 'OWNER';
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [email, setEmail] = useState('');
  const [joinDate, setJoinDate] = useState(toDateInputValue(trip.startDate));
  const [leaveDate, setLeaveDate] = useState(toDateInputValue(trip.endDate));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editJoin, setEditJoin] = useState('');
  const [editLeave, setEditLeave] = useState('');
  const [removeTarget, setRemoveTarget] = useState<TripMember | null>(null);
  const [error, setError] = useState<string | null>(null);

  const inviteMutation = useMutation({
    mutationFn: () =>
      inviteMemberApi(trip.id, {
        email: email.trim(),
        joinDate,
        leaveDate
      }),
    onSuccess: (member) => {
      void queryClient.invalidateQueries({ queryKey: ['trip', trip.id] });
      setEmail('');
      setError(null);
      toast(`Added ${member.user.name} to the trip.`, 'success');
    },
    onError: (err) => setError(getApiErrorMessage(err))
  });

  const updateDatesMutation = useMutation({
    mutationFn: (memberId: string) =>
      updateMemberDatesApi(trip.id, memberId, {
        joinDate: editJoin,
        leaveDate: editLeave
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['trip', trip.id] });
      setEditingId(null);
      setError(null);
      toast('Member participation dates updated.', 'success');
    },
    onError: (err) => setError(getApiErrorMessage(err))
  });

  const removeMutation = useMutation({
    mutationFn: (memberId: string) => removeMemberApi(trip.id, memberId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['trip', trip.id] });
      setRemoveTarget(null);
      setError(null);
      toast('Member removed from trip.', 'info');
    },
    onError: (err) => {
      setRemoveTarget(null);
      setError(getApiErrorMessage(err));
    }
  });

  return (
    <div className="space-y-6">
      <ErrorBanner message={error} />

      {isOwner && (
        <Card>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              inviteMutation.mutate();
            }}
            className="space-y-4"
          >
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Invite Member by Email</h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Or share invite code{' '}
                <span className="font-mono font-semibold text-brand-800">{trip.inviteCode}</span>{' '}
                so friends can join directly.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div className="sm:col-span-2">
                <Input
                  label="Friend's Email"
                  type="email"
                  placeholder="friend@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <Input
                label="Join Date"
                type="date"
                value={joinDate}
                onChange={(e) => setJoinDate(e.target.value)}
                required
              />
              <Input
                label="Leave Date"
                type="date"
                value={leaveDate}
                onChange={(e) => setLeaveDate(e.target.value)}
                required
              />
            </div>
            <div>
              <Button type="submit" loading={inviteMutation.isPending}>
                <UserPlus className="h-4 w-4" />
                <span>Add Member</span>
              </Button>
            </div>
          </form>
        </Card>
      )}

      <Card padding="none" className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-100 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Member</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Join Date</th>
              <th className="px-4 py-3">Leave Date</th>
              <th className="px-4 py-3">UPI ID</th>
              {isOwner && <th className="px-4 py-3 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {trip.members.map((member) => {
              const isEditing = editingId === member.id;
              return (
                <tr key={member.id}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <Avatar name={member.user.name} size="sm" />
                      <div>
                        <div className="font-medium text-slate-900">{member.user.name}</div>
                        <div className="text-xs text-slate-500">{member.user.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={member.role === 'OWNER' ? 'teal' : 'neutral'}>
                      {member.role === 'OWNER' ? 'Owner' : 'Member'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700">
                    {isEditing ? (
                      <input
                        type="date"
                        className="rounded-lg border border-slate-300 px-2 py-1 text-xs"
                        value={editJoin}
                        onChange={(e) => setEditJoin(e.target.value)}
                      />
                    ) : (
                      formatDateShort(member.joinDate)
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700">
                    {isEditing ? (
                      <input
                        type="date"
                        className="rounded-lg border border-slate-300 px-2 py-1 text-xs"
                        value={editLeave}
                        onChange={(e) => setEditLeave(e.target.value)}
                      />
                    ) : (
                      formatDateShort(member.leaveDate)
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">
                    {member.user.upiId || '—'}
                  </td>
                  {isOwner && (
                    <td className="px-4 py-3 text-right">
                      {isEditing ? (
                        <div className="inline-flex gap-1.5">
                          <Button
                            size="sm"
                            loading={updateDatesMutation.isPending}
                            onClick={() => updateDatesMutation.mutate(member.id)}
                          >
                            Save
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setEditingId(null)}
                          >
                            Cancel
                          </Button>
                        </div>
                      ) : (
                        <div className="inline-flex gap-1.5">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              setEditingId(member.id);
                              setEditJoin(toDateInputValue(member.joinDate));
                              setEditLeave(toDateInputValue(member.leaveDate));
                            }}
                          >
                            Edit Dates
                          </Button>
                          {member.role !== 'OWNER' && (
                            <Button
                              variant="danger"
                              size="sm"
                              onClick={() => setRemoveTarget(member)}
                            >
                              Remove
                            </Button>
                          )}
                        </div>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>

      <ConfirmDialog
        open={Boolean(removeTarget)}
        title="Remove Member?"
        message={`Remove ${removeTarget?.user.name} from "${trip.name}"?`}
        confirmLabel="Remove"
        loading={removeMutation.isPending}
        onConfirm={() => {
          if (removeTarget) removeMutation.mutate(removeTarget.id);
        }}
        onCancel={() => setRemoveTarget(null)}
      />
    </div>
  );
}
