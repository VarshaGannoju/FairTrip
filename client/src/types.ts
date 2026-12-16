export type MemberRole = 'OWNER' | 'MEMBER';
export type TravelMode = 'car' | 'bus' | 'train' | 'flight' | 'bike' | 'walk';
export type ExpenseCategory =
  | 'hotel'
  | 'food'
  | 'transport'
  | 'activities'
  | 'shopping'
  | 'other';
export type SplitMethod = 'EQUAL' | 'EXACT' | 'TIME_BASED';

export interface User {
  id: string;
  name: string;
  email: string;
  upiId: string | null;
  createdAt?: string;
}

export interface TripListItem {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  currency: string;
  inviteCode: string;
  ownerId: string;
  role: MemberRole;
  memberCount: number;
  stopCount: number;
  expenseCount: number;
  totalSpendPaise: number;
}

export interface TripMember {
  id: string;
  tripId: string;
  userId: string;
  role: MemberRole;
  joinDate: string;
  leaveDate: string;
  user: {
    id: string;
    name: string;
    email: string;
    upiId: string | null;
  };
}

export interface Stop {
  id: string;
  tripId: string;
  name: string;
  lat: number;
  lng: number;
  arrivalAt: string;
  departureAt: string;
  travelMode: TravelMode;
  orderIndex: number;
  totalExpensePaise?: number;
}

export interface TripDetail {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  currency: string;
  inviteCode: string;
  ownerId: string;
  members: TripMember[];
  stops: Stop[];
}

export interface ExpensePayer {
  id: string;
  memberId: string;
  amountPaise: number;
  member: {
    id: string;
    user: { id: string; name: string; email: string };
  };
}

export interface ExpenseSplit {
  id: string;
  memberId: string;
  sharePaise: number;
  member: {
    id: string;
    user: { id: string; name: string; email: string };
  };
}

export interface Expense {
  id: string;
  tripId: string;
  title: string;
  amountPaise: number;
  category: ExpenseCategory;
  date: string;
  rangeStart: string | null;
  rangeEnd: string | null;
  stopId: string | null;
  splitMethod: SplitMethod;
  stop: { id: string; name: string } | null;
  createdBy: { id: string; name: string; email: string };
  payers: ExpensePayer[];
  splits: ExpenseSplit[];
}

export interface PendingTransfer {
  fromMemberId: string;
  fromName: string;
  fromEmail: string;
  toMemberId: string;
  toUserId: string;
  toName: string;
  toEmail: string;
  toUpiId: string | null;
  amountPaise: number;
  upiLink: string | null;
}

export interface PaidSettlement {
  id: string;
  fromMemberId: string;
  fromName: string;
  toMemberId: string;
  toUserId: string;
  toName: string;
  amountPaise: number;
  status: 'PAID';
  paidAt: string;
}

export interface MemberBalance {
  memberId: string;
  userId: string;
  name: string;
  email: string;
  upiId: string | null;
  rawNetPaise: number;
  outstandingPaise: number;
}

export interface SettlementPlan {
  currency: string;
  memberBalances: MemberBalance[];
  pendingTransfers: PendingTransfer[];
  paidSettlements: PaidSettlement[];
}

export interface TripSummary {
  trip: {
    id: string;
    name: string;
    startDate: string;
    endDate: string;
    currency: string;
    inviteCode: string;
    ownerId: string;
  };
  totalSpendPaise: number;
  expenseCount: number;
  memberSpend: Array<{
    memberId: string;
    userId: string;
    name: string;
    email: string;
    upiId: string | null;
    role: MemberRole;
    joinDate: string;
    leaveDate: string;
    paidPaise: number;
    owedPaise: number;
    netPaise: number;
    outstandingPaise: number;
  }>;
  categorySpend: Array<{ category: ExpenseCategory; amountPaise: number }>;
  daySpend: Array<{ date: string; amountPaise: number }>;
  stopSpend: Array<{ stopId: string; stopName: string; amountPaise: number }>;
  settlementPlan: SettlementPlan;
}
