// Reports controllers. All endpoints require sign-in and deal access;
// every report run is logged in the audit log (spec 3.6). Dollar amounts
// are masked for Viewer / External roles, never shown as $0.
import { getStore, computeKpis, logAudit, addReportView, getReportViewsFor, getReportView, deleteReportView } from '../store.js';
import { isMongoConnected } from '../config/db.js';
import { ReportView } from '../models/ReportView.js';
import { getNotes } from '../services/contractService.js';
import {
  CANNED_REPORTS, OBJECT_FIELDS, OPERATORS,
  getObjectRows, runView, runCannedReport, maskReport,
} from '../services/reportsService.js';
import { DEAL_ID } from '../services/access.js';

function reportData(user) {
  const store = getStore();
  return {
    contract: store.contract,
    invoices: store.invoices,
    flags: store.flags,
    notes: getNotes(user), // visibility-filtered: internal notes never leak
    milestones: store.milestones,
    kpis: computeKpis(), // raw: redaction happens in maskReport, not here
    reviewActions: store.reviewActions,
  };
}

function validateViewBody(body, user) {
  const { name, object, scope, filters, columns, sort, groupBy, dealId } = body || {};
  if (!name || !String(name).trim()) {
    const err = new Error('View name is required.'); err.status = 400; throw err;
  }
  if (!OBJECT_FIELDS[object]) {
    const err = new Error(`object must be one of: ${Object.keys(OBJECT_FIELDS).join(', ')}`); err.status = 400; throw err;
  }
  if (!['private', 'org', 'deal'].includes(scope)) {
    const err = new Error('scope must be private, org, or deal.'); err.status = 400; throw err;
  }
  if (scope === 'deal' && dealId && dealId !== DEAL_ID) {
    const err = new Error('deal scope requires this deal.'); err.status = 400; throw err;
  }
  if (user.role === 'viewer' && scope === 'org') {
    const err = new Error('Viewers cannot save an org-shared view. Save it as private instead.'); err.status = 403; throw err;
  }
  const filterList = filters || [];
  if (!Array.isArray(filterList) || filterList.length > 5) {
    const err = new Error('At most 5 filters.'); err.status = 400; throw err;
  }
  for (const f of filterList) {
    if (!OBJECT_FIELDS[object].includes(f.field)) {
      const err = new Error(`Filter field "${f.field}" does not belong to object "${object}".`); err.status = 400; throw err;
    }
    if (!OPERATORS.includes(f.operator)) {
      const err = new Error(`Operator must be one of: ${OPERATORS.join(', ')}`); err.status = 400; throw err;
    }
  }
  for (const c of columns || []) {
    if (!OBJECT_FIELDS[object].includes(c)) {
      const err = new Error(`Column "${c}" does not belong to object "${object}".`); err.status = 400; throw err;
    }
  }
  if (groupBy && !OBJECT_FIELDS[object].includes(groupBy)) {
    const err = new Error(`Group by "${groupBy}" does not belong to object "${object}".`); err.status = 400; throw err;
  }
  return {
    name: String(name).trim(), object, scope,
    filters: filterList, columns: columns || [], sort: sort || null, groupBy: groupBy || null,
    dealId: scope === 'deal' ? DEAL_ID : (dealId || null),
  };
}

export function listReports(req, res) {
  res.json({ reports: CANNED_REPORTS });
}

export function runReport(req, res, next) {
  try {
    const report = runCannedReport(req.params.reportId, reportData(req.user));
    logAudit({ user: req.user, action: 'report.run', target: req.params.reportId, detail: `canned report: ${report.title}` });
    res.json(maskReport(report, req.user));
  } catch (err) { next(err); }
}

export function listViews(req, res, next) {
  try {
    const object = req.params.object;
    if (!OBJECT_FIELDS[object]) {
      const err = new Error(`Unknown object: ${object}`); err.status = 404; return next(err);
    }
    res.json({ views: getReportViewsFor(req.user, object) });
  } catch (err) { next(err); }
}

export async function saveView(req, res, next) {
  try {
    const view = validateViewBody(req.body, req.user);
    const saved = addReportView({
      ...view, ownerId: req.user.userId, orgId: req.user.orgId, isCanned: false,
    });
    logAudit({ user: req.user, action: 'report.view.save', target: saved.viewId, detail: `${view.name} (${view.object}, ${view.scope})` });
    if (isMongoConnected()) {
      try { await ReportView.create({ ...saved, _id: undefined }); } catch (err) { console.log('Could not persist report view to MongoDB:', err.message); }
    }
    res.status(201).json(saved);
  } catch (err) { next(err); }
}

export function runSavedView(req, res, next) {
  try {
    const view = getReportView(req.params.viewId);
    if (!view) {
      const err = new Error(`View not found: ${req.params.viewId}`); err.status = 404; return next(err);
    }
    // Never visible across orgs: private views only for the owner, org
    // views only inside the org, deal views only for deal parties.
    if (view.scope === 'private' && view.ownerId !== req.user.userId) {
      const err = new Error('You do not have access to this view.'); err.status = 403; return next(err);
    }
    if (view.scope === 'org' && view.orgId !== req.user.orgId) {
      const err = new Error('You do not have access to this view.'); err.status = 403; return next(err);
    }
    const report = runView(view.object, view, reportData(req.user));
    logAudit({ user: req.user, action: 'report.view.run', target: view.viewId, detail: `${view.name} (${view.object})` });
    res.json(maskReport({ ...report, id: view.viewId, title: view.name, object: view.object, description: `Saved view: ${view.name}` }, req.user));
  } catch (err) { next(err); }
}

export function removeView(req, res, next) {
  try {
    const view = getReportView(req.params.viewId);
    if (!view) {
      const err = new Error(`View not found: ${req.params.viewId}`); err.status = 404; return next(err);
    }
    const isOwner = view.ownerId === req.user.userId;
    const isAdmin = req.user.role === 'org-admin' && view.orgId === req.user.orgId;
    if (!isOwner && !isAdmin) {
      const err = new Error('Only the owner or an Org Admin can delete this view.'); err.status = 403; return next(err);
    }
    deleteReportView(req.params.viewId);
    logAudit({ user: req.user, action: 'report.view.delete', target: view.viewId, detail: view.name });
    res.json({ deleted: true, viewId: view.viewId });
  } catch (err) { next(err); }
}

export default { listReports, runReport, listViews, saveView, runSavedView, removeView };
