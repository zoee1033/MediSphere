import React from 'react';
import { KeyRound } from 'lucide-react';
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../ui';

export function PermissionsCard({ permissions = [], theme = 'patient' }) {
  return (
    <Card theme={theme}>
      <CardHeader className="flex items-start justify-between gap-3">
        <div>
          <CardTitle theme={theme}>Active Role Permissions</CardTitle>
          <CardDescription theme={theme}>
            Server-verified RBAC capabilities granted to your current session.
          </CardDescription>
        </div>
        <KeyRound
          className={`h-5 w-5 ${
            theme === 'admin' ? 'text-cmd-mint' : 'text-forest'
          }`}
          aria-hidden="true"
        />
      </CardHeader>
      <CardContent>
        <div className="flex flex-wrap gap-2">
          {permissions.map((perm) => (
            <Badge key={perm} theme={theme} variant="default">
              <span className="font-mono text-[11px]">{perm}</span>
            </Badge>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
