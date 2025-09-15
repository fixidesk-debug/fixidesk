<?php

namespace Espo\Entities;

use Espo\Core\ORM\Entity;

class Tenant extends Entity
{
    public const ENTITY_TYPE = 'Tenant';

    protected $entityType = 'Tenant';

    protected function _getSettings(): ?array
    {
        $settings = $this->get('settingsData');
        if (is_string($settings)) {
            return json_decode($settings, true);
        }
        return $settings;
    }

    protected function _setSettings(?array $settings): void
    {
        $this->set('settingsData', json_encode($settings));
    }

    protected function _getLimits(): ?array
    {
        $limits = $this->get('limitsData');
        if (is_string($limits)) {
            return json_decode($limits, true);
        }
        return $limits;
    }

    protected function _setLimits(?array $limits): void
    {
        $this->set('limitsData', json_encode($limits));
    }

    public function isActive(): bool
    {
        return $this->get('isActive') === true;
    }

    public function getDomain(): ?string
    {
        return $this->get('domain');
    }

    public function getSubscriptionPlan(): ?string
    {
        return $this->get('subscriptionPlan');
    }

    public function getMaxUsers(): ?int
    {
        $limits = $this->getLimits();
        return $limits['maxUsers'] ?? null;
    }

    public function getMaxStorage(): ?int
    {
        $limits = $this->getLimits();
        return $limits['maxStorage'] ?? null;
    }
}
