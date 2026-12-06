import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCurrency, type AnalyticsSnapshot } from '@smartserve/shared';
import { Card, CardHeader } from '../ui/Card';
import { DemoDataBadge } from '../ui/Badge';

export function AnalyticsCharts({
  analytics,
  currency = 'INR',
}: {
  analytics: AnalyticsSnapshot;
  currency?: string;
}) {
  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
      <Card>
        <CardHeader
          title="Daily Revenue & Order Volume"
          subtitle="7-day revenue trajectory"
          action={analytics.isDemo ? <DemoDataBadge /> : null}
          className="mb-4"
        />
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={analytics.dailyRevenue}>
              <defs>
                <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#174B3A" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#174B3A" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E1D8" />
              <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#758078' }} />
              <YAxis tick={{ fontSize: 11, fill: '#758078' }} />
              <Tooltip
                formatter={(val: number) => formatCurrency(val, currency)}
                contentStyle={{ borderRadius: 12, borderColor: '#E5E1D8', fontSize: 12 }}
              />
              <Area
                type="monotone"
                dataKey="revenue"
                stroke="#102A25"
                strokeWidth={2.5}
                fill="url(#revGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Popular Dishes"
          subtitle="Most ordered dishes by portion count"
          action={analytics.isDemo ? <DemoDataBadge /> : null}
          className="mb-4"
        />
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={analytics.popularItems} layout="vertical" margin={{ left: 24 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E1D8" />
              <XAxis type="number" tick={{ fontSize: 11, fill: '#758078' }} />
              <YAxis
                dataKey="name"
                type="category"
                width={130}
                tick={{ fontSize: 11, fill: '#18231F' }}
              />
              <Tooltip contentStyle={{ borderRadius: 12, borderColor: '#E5E1D8', fontSize: 12 }} />
              <Bar dataKey="count" fill="#E7A64B" radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Peak Ordering Hours"
          subtitle="Kitchen demand curve across service windows"
          action={analytics.isDemo ? <DemoDataBadge /> : null}
          className="mb-4"
        />
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={analytics.peakHours}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E1D8" />
              <XAxis dataKey="hour" tick={{ fontSize: 11, fill: '#758078' }} />
              <YAxis tick={{ fontSize: 11, fill: '#758078' }} />
              <Tooltip contentStyle={{ borderRadius: 12, borderColor: '#E5E1D8', fontSize: 12 }} />
              <Bar dataKey="orders" fill="#174B3A" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Weekly Revenue & Table Utilization"
          subtitle="4-week revenue performance"
          action={analytics.isDemo ? <DemoDataBadge /> : null}
          className="mb-4"
        />
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={analytics.weeklyRevenue}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E1D8" />
              <XAxis dataKey="week" tick={{ fontSize: 12, fill: '#758078' }} />
              <YAxis tick={{ fontSize: 11, fill: '#758078' }} />
              <Tooltip
                formatter={(val: number) => formatCurrency(val, currency)}
                contentStyle={{ borderRadius: 12, borderColor: '#E5E1D8', fontSize: 12 }}
              />
              <Bar dataKey="revenue" fill="#102A25" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
}
